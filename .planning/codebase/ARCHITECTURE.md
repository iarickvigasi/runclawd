# Architecture

**Analysis Date:** 2026-02-20

## Pattern Overview

**Overall:** Hub-and-Spoke Microservices with Shared-Nothing Tools

**Key Characteristics:**
- The API service (not yet implemented) is the exclusive orchestrator — tools never call each other
- Every tool is an independent Hono HTTP service with its own Dockerfile, `/health` endpoint, and OpenAPI spec
- All inter-service communication uses Bearer token auth with a shared `INTERNAL_AUTH_SECRET`
- All functions return `Result<T>` — exceptions are never thrown for expected errors
- All HTTP responses use a unified envelope `{ ok, data?, error? }`

## Layers

**Shared Foundation:**
- Purpose: Reusable types and config utilities consumed by all tools and services
- Location: `shared/types/src/`, `shared/config/src/`
- Contains: `Result<T>` type + helpers, `ApiResponse<T>` envelope, Zod-based env loader
- Depends on: Nothing (leaf packages)
- Used by: Every tool and service

**Tools (Hono HTTP Services):**
- Purpose: Single-responsibility backend processes — each does exactly one job
- Location: `tools/provisioner/`, `tools/vault/`, `tools/agent-client/`
- Contains: Hono app setup, route handlers, domain logic, provider/client abstractions
- Depends on: `@shikigami/types`, `@shikigami/config`
- Used by: API service (hub) exclusively

**Services (planned):**
- Purpose: User-facing API gateway (Fastify) and web UI (Next.js)
- Location: `services/` (directory referenced in workspaces, not yet present on disk)
- Contains: Will house the Fastify API hub and Next.js web frontend
- Depends on: All tools via internal HTTP calls

## Data Flow

**User Chat Request (planned end-to-end):**
1. User sends message through Next.js web client
2. Web client POSTs to Fastify API service
3. API service authenticates the request, resolves user's VM details
4. API service calls `agent-client` tool: `POST /chat` with `gatewayUrl`, `authToken`, `messages`
5. `agent-client` forwards to OpenClaw Gateway running on user's VPS: `POST /v1/chat/completions`
6. Gateway response flows back up through `agent-client` → API → web client

**VM Provisioning Flow:**
1. API service calls `provisioner` tool: `POST /servers`
2. Provisioner calls Hetzner or DigitalOcean cloud API
3. Returns `ProvisionJob` immediately (async — job ID for polling)
4. API service polls `GET /jobs/:jobId` until `status: 'success'`

**Credential Storage Flow:**
1. API service calls `vault` tool: `PUT /credentials/:userId/:name`
2. Vault encrypts value with AES-256-GCM using master key
3. Stores `base64(iv + ciphertext + authTag)` in PostgreSQL
4. Retrieval: `GET /credentials/:userId/:name` → decrypt → return plaintext

**State Management:**
- Provisioner: Stateless — all state lives in cloud provider APIs (Hetzner/DigitalOcean)
- Vault: Stateful — PostgreSQL is the system of record for encrypted credentials
- Agent-client: Stateless — caller provides `gatewayUrl` and `authToken` per request

## Key Abstractions

**Result<T> Pattern:**
- Purpose: Typed error handling without exceptions for expected failures
- Examples: `shared/types/src/result.ts`
- Pattern: Every function that can fail returns `Result<T> = { ok: true, data: T } | { ok: false, error: { code, message } }`. Use `ok(data)` and `err(code, message)` helpers.

```typescript
// From shared/types/src/result.ts
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
```

**CloudProvider Interface:**
- Purpose: Abstracts Hetzner and DigitalOcean behind a single contract so route handlers don't know which provider is active
- Examples: `tools/provisioner/src/providers/interface.ts`, `tools/provisioner/src/providers/hetzner.ts`, `tools/provisioner/src/providers/digitalocean.ts`
- Pattern: Route handlers call `c.get('provider')` to get the injected `CloudProvider` instance. Provider selection happens at startup via `DEFAULT_PROVIDER` env var.

**GatewayClient Interface:**
- Purpose: Abstracts all HTTP calls to OpenClaw Gateways — route handlers never use raw `fetch` against gateway URLs
- Examples: `tools/agent-client/src/openclaw/interface.ts`, `tools/agent-client/src/openclaw/client.ts`
- Pattern: `OpenClawClient` implements `GatewayClient`. Routes receive the client via factory function injection.

**ApiResponse<T> Envelope:**
- Purpose: All HTTP responses from all tools use the same JSON shape
- Examples: `shared/types/src/envelope.ts`
- Pattern: Use `successResponse(data)` for 2xx, `errorResponse(code, message)` for errors

**Env Schema Pattern:**
- Purpose: Fail-fast validated config — if required env vars are missing, the process won't start
- Examples: `tools/provisioner/src/env.ts`, `tools/vault/src/env.ts`, `tools/agent-client/src/env.ts`
- Pattern: Define a Zod schema with `createEnvSchema()`, load with `loadEnv()`. Returns a fully-typed config object.

## Entry Points

**Provisioner Tool:**
- Location: `tools/provisioner/src/index.ts`
- Triggers: `bun run tools/provisioner/src/index.ts` (via Docker CMD)
- Responsibilities: Loads config, selects cloud provider, wires Hono middleware (auth + provider injection), mounts `/health` and `/servers` routes, starts Bun HTTP server on port 4001, registers SIGTERM/SIGINT handlers

**Vault Tool:**
- Location: `tools/vault/src/index.ts`
- Triggers: `bun run src/index.ts` from within `tools/vault/` (Docker CMD)
- Responsibilities: Loads config, validates master key format, initializes PostgreSQL + Drizzle, wires Hono auth middleware, mounts `/health` and `/credentials` routes, starts Bun server on port 4002

**Agent-Client Tool:**
- Location: `tools/agent-client/src/index.ts`
- Triggers: `bun run tools/agent-client/src/index.ts` (via Docker CMD)
- Responsibilities: Loads config, rejects `latest` image tag, creates `OpenClawClient`, wires Hono bearer auth middleware, mounts health and chat/tools routes, starts Bun server on port 4003

**DB Migrations (Vault):**
- Location: `tools/vault/src/db/migrate.ts`
- Triggers: Run separately before vault service starts
- Responsibilities: Connects to PostgreSQL, runs Drizzle migrations from `./drizzle` folder

## Error Handling

**Strategy:** Result pattern for expected errors, exceptions only for truly unexpected runtime failures (e.g., OOM). Global error handlers in each Hono app catch any unhandled throws and return `{ ok: false, error: { code: 'INTERNAL_ERROR', ... } }` with HTTP 500.

**Patterns:**
- All provider methods return `Result<T>`, never throw
- Route handlers check `result.ok` and call `errorResponse()` before returning
- Crypto functions (`encrypt`/`decrypt`) wrap node:crypto in try/catch and return `err(...)` on failure
- Gateway client wraps `fetch` in try/catch, maps `AbortError` to `TIMEOUT`, network errors to `GATEWAY_UNREACHABLE`

```typescript
// Standard route handler pattern
const result = await provider.createServer(spec);
if (!result.ok) {
  return c.json(errorResponse(result.error.code, result.error.message), 500);
}
return c.json(successResponse(result.data), 202);
```

## Cross-Cutting Concerns

**Logging:** Structured JSON via pino in all tools. Logger initialized at startup with `name` tag identifying the service. Never use `console.log`. Level controlled by `LOG_LEVEL` env var.

**Validation:** Zod at two layers — env var validation at startup (fail-fast) and request body validation inline in route handlers (manual checks, not Zod middleware yet).

**Authentication:** Shared secret Bearer token. Every tool checks `Authorization: Bearer <INTERNAL_AUTH_SECRET>` on all routes except `/health`. The `/health` endpoint is always unauthenticated (used by Docker health checks and load balancers).

**Service Ports:**
- Provisioner: 4001
- Vault: 4002
- Agent-Client: 4003

---

*Architecture analysis: 2026-02-20*
