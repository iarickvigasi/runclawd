# Architecture

**Analysis Date:** 2026-02-23

## Pattern Overview

**Overall:** Hub-and-Spoke Microservices with Shared Library Core

**Key Characteristics:**
- The API service (`services/api`) is the single hub — it is the only process that calls tools
- Tools (`tools/*`) are single-purpose HTTP microservices; they never call each other
- All services share a Result<T> error pattern and unified HTTP response envelope via `@shikigami/types`
- Configuration is 12-factor (environment variables only), validated at startup via Zod in `@shikigami/config`
- Each tool exposes a `/health` endpoint with no authentication for load-balancer probing

## Layers

**Web Frontend (Next.js App Router):**
- Purpose: User-facing interface, authentication session management
- Location: `services/web/src/`
- Contains: Next.js App Router pages, layout, middleware, Clerk auth components
- Depends on: `@shikigami/auth` (Clerk wrappers), Next.js
- Used by: End users via browser

**API Service (Fastify hub):**
- Purpose: Central orchestrator; receives requests from the web client and calls internal tools
- Location: `services/api/src/`
- Contains: Fastify server entry, route handlers, Drizzle DB client, env schema
- Depends on: `@shikigami/types`, `@shikigami/config`, `@shikigami/auth`, PostgreSQL via Drizzle
- Used by: Web client (external), tools never call this

**Tools (Hono microservices):**
- Purpose: Single-purpose, stateless (or independently stateful) services called only by the API hub
- Location: `tools/provisioner/`, `tools/vault/`, `tools/agent-client/`
- Contains: Hono server entry, route handlers, provider/crypto/client abstractions, env schema
- Depends on: `@shikigami/types`, `@shikigami/config`; some tools also use PostgreSQL
- Used by: API service only

**Shared Packages:**
- Purpose: Common type primitives and configuration utilities consumed by all layers
- Location: `shared/types/`, `shared/config/`, `shared/auth/`
- Contains: `Result<T>` type + helpers, `ApiResponse<T>` envelope, Zod env loader, Clerk re-exports
- Depends on: Zod (config), Clerk SDKs (auth)
- Used by: Every service and tool

## Data Flow

**User Chat Request:**
1. Browser sends authenticated request to Next.js web (`services/web/`)
2. Next.js middleware (`services/web/src/middleware.ts`) validates Clerk session; redirects unauthenticated to `/unauthorized`
3. Web client calls API service (`services/api/`)
4. API service validates Clerk JWT via `clerkPlugin` on the protected scope
5. API service retrieves user credentials from vault (`tools/vault/`) if needed
6. API service calls agent-client (`tools/agent-client/`) with `gatewayUrl`, `authToken`, and messages
7. Agent-client proxies the request to the user's OpenClaw Gateway on their VPS
8. Response travels back: Gateway → agent-client → API service → web client → browser

**User Account Creation (Webhook):**
1. Clerk sends a signed `user.created` event to `POST /api/webhooks`
2. API service verifies webhook signature via `verifyWebhook()` from `@shikigami/auth/fastify`
3. On success, API inserts or upserts a `users` row in PostgreSQL
4. If a user calls `GET /api/users/me` before their webhook arrives (race condition), the API creates a minimal record with `email: 'pending@webhook'` and upserts when the webhook arrives

**VPS Provisioning:**
1. API service calls `POST /servers` on provisioner (`tools/provisioner/`)
2. Provisioner routes the request through the active `CloudProvider` implementation (Hetzner or DigitalOcean)
3. Provider call is async — provisioner returns a `ProvisionJob` immediately
4. Caller polls `GET /jobs/:jobId` to track async completion

**State Management:**
- Web layer: Stateless — auth state held entirely in Clerk sessions (browser cookies)
- API service: Owns the `users` table in PostgreSQL (Drizzle ORM)
- Vault tool: Owns the `credentials` table in PostgreSQL (Drizzle ORM), values AES-256-GCM encrypted
- Provisioner: Stateless — no database; queries cloud provider APIs for current state
- Agent-client: Stateless — no database; each request carries its own `gatewayUrl` and `authToken`

## Key Abstractions

**Result<T> Pattern:**
- Purpose: Typed error propagation without exceptions for expected failures
- Definition: `shared/types/src/result.ts`
- Shape: `{ ok: true; data: T } | { ok: false; error: { code: string; message: string } }`
- Helpers: `ok(data)` and `err(code, message)` — use these everywhere
- Used by: Every tool's internal functions and all provider/client method return types

**ApiResponse<T> Envelope:**
- Purpose: Unified HTTP response format across all services and tools
- Definition: `shared/types/src/envelope.ts`
- Shape: `{ ok: boolean; data?: T; error?: { code: string; message: string } }`
- Helpers: `successResponse(data)` and `errorResponse(code, message)`
- Used by: All Fastify and Hono route handlers

**CloudProvider Interface:**
- Purpose: Abstract multi-cloud VPS lifecycle (Hetzner, DigitalOcean) behind a single contract
- Definition: `tools/provisioner/src/providers/interface.ts`
- Concrete implementations: `tools/provisioner/src/providers/hetzner.ts`, `tools/provisioner/src/providers/digitalocean.ts`
- All methods return `Result<T>` — never throw
- Route handlers access the active provider via Hono context variable (`c.get('provider')`), never importing concrete classes directly

**GatewayClient Interface:**
- Purpose: Abstract all HTTP calls to user OpenClaw Gateways behind a typed contract
- Definition: `tools/agent-client/src/openclaw/interface.ts`
- Concrete implementation: `tools/agent-client/src/openclaw/client.ts` (`OpenClawClient`)
- Methods: `sendMessage`, `invokeTool`, `checkHealth` — all return `Result<T>`
- Agent-client is stateless about users: caller provides `gatewayUrl` and `authToken` per request

**Typed Environment Config:**
- Purpose: Fail-fast, fully typed environment variable loading using Zod
- Definition: `shared/config/src/env.ts`
- Pattern: Each service/tool defines a local `env.ts` using `createEnvSchema()` + `loadEnv()`
- Examples: `services/api/src/env.ts`, `tools/provisioner/src/env.ts`, `tools/vault/src/env.ts`, `tools/agent-client/src/env.ts`

**Auth Abstraction (`@shikigami/auth`):**
- Purpose: Re-exports Clerk SDK components with consistent import paths across Next.js and Fastify
- Definition: `shared/auth/src/`
- Fastify entry (`shared/auth/src/fastify.ts`): exports `clerkPlugin`, `getAuth`, `verifyWebhook`
- Next.js entry (`shared/auth/src/nextjs.ts`): exports `ClerkProvider`, `clerkMiddleware`, `createRouteMatcher`, `currentUser`, UI components

## Entry Points

**Web Client:**
- Location: `services/web/src/app/layout.tsx`
- Triggers: Next.js App Router — every page render
- Responsibilities: Wraps all pages in `<ClerkProvider>`, sets global metadata

**Web Middleware:**
- Location: `services/web/src/middleware.ts`
- Triggers: Every matched HTTP request to the Next.js server (matcher excludes static assets)
- Responsibilities: Checks Clerk session; redirects unauthenticated requests to `/unauthorized`

**API Service:**
- Location: `services/api/src/index.ts`
- Triggers: Process start via `bun run src/index.ts`
- Responsibilities: Initializes PostgreSQL, registers routes in auth scope tiers (public, webhook-signed, Clerk-protected), starts Fastify on `PORT` (default 4010), registers graceful shutdown

**Provisioner Tool:**
- Location: `tools/provisioner/src/index.ts`
- Triggers: Process start via `bun run src/index.ts`
- Responsibilities: Selects cloud provider from `DEFAULT_PROVIDER` env var, mounts Hono routes, starts `Bun.serve` on `PORT` (default 4001)

**Vault Tool:**
- Location: `tools/vault/src/index.ts`
- Triggers: Process start via `bun run src/index.ts`
- Responsibilities: Validates `VAULT_MASTER_KEY` format (64 hex chars), initializes PostgreSQL, mounts Hono routes, starts `Bun.serve` on `PORT` (default 4002)

**Agent-Client Tool:**
- Location: `tools/agent-client/src/index.ts`
- Triggers: Process start via `bun run src/index.ts`
- Responsibilities: Rejects `OPENCLAW_IMAGE_TAG=latest` at startup, instantiates `OpenClawClient`, mounts Hono routes, starts `Bun.serve` on `PORT` (default 4003)

## Error Handling

**Strategy:** Result<T> pattern for expected errors; exceptions reserved for truly unrecoverable failures (process exit)

**Patterns:**
- All tool/provider methods return `Result<T>` — callers check `result.ok` before accessing `result.data`
- Route handlers use `errorResponse(code, message)` to map `result.error` to HTTP responses
- Hono tools register a global `app.onError` handler that returns a 500 envelope for unhandled exceptions
- Fastify API service relies on Fastify's built-in error logging (logger is pino)
- Startup failures (missing env vars, bad master key) throw synchronously and crash the process with a clear message

## Cross-Cutting Concerns

**Logging:**
- Framework: `pino` with `{ name: '<service>' }` for log source identification
- Level: Configurable via `LOG_LEVEL` env var (default `info`)
- Format: Structured JSON in all services and tools
- Rule: Never use `console.log` in production code

**Validation:**
- Input validation: Manual checks in route handlers (type guards, required field checks)
- Environment validation: Zod schema via `@shikigami/config` at process startup

**Authentication:**
- External (user-facing): Clerk JWT validated by `clerkPlugin` (Fastify) or `clerkMiddleware` (Next.js)
- Internal (service-to-service): Shared secret Bearer token checked in each tool's auth middleware
- Webhooks: Svix signature verification via `verifyWebhook()` — separate from Clerk session auth

**Database Access:**
- ORM: Drizzle ORM with `postgres.js` driver
- API service schema: `services/api/src/db/schema.ts` (users table)
- Vault schema: `tools/vault/src/db/schema.ts` (credentials table)
- Migrations: `drizzle-kit generate` + `bun run src/db/migrate.ts` per service

---

*Architecture analysis: 2026-02-23*
