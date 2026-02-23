# External Integrations

**Analysis Date:** 2026-02-23

## APIs & External Services

**Authentication (Clerk):**
- Clerk - User authentication, session management, and user lifecycle webhooks
  - SDK/Client: `@clerk/backend` 1.27.0, `@clerk/fastify` 2.6.0, `@clerk/nextjs` 6.38.0
  - Abstracted in: `shared/auth/src/fastify.ts` (re-exports `clerkPlugin`, `getAuth`, `verifyWebhook`) and `shared/auth/src/nextjs.ts` (re-exports `ClerkProvider`, `clerkMiddleware`, etc.)
  - Next.js usage: `ClerkProvider` wraps root layout at `services/web/src/app/layout.tsx`; `clerkMiddleware` protects routes at `services/web/src/middleware.ts`
  - Fastify usage: `clerkPlugin` registered on protected route scope in `services/api/src/index.ts`
  - Auth env vars: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`

**Cloud Infrastructure - Hetzner Cloud (primary provider):**
- Hetzner Cloud REST API (`https://api.hetzner.cloud/v1`)
  - Used by: `tools/provisioner/src/providers/hetzner.ts`
  - Operations: create/delete/rebuild/get/list servers, create/delete snapshots, get job status
  - Default server type: `cx23`, default image: `ubuntu-24.04`
  - Auth: Bearer token via `HETZNER_API_TOKEN` env var
  - No SDK; raw `fetch` calls wrapped in `HetznerProvider` class implementing `CloudProvider` interface

**Cloud Infrastructure - DigitalOcean (secondary provider):**
- DigitalOcean REST API (`https://api.digitalocean.com/v2`)
  - Used by: `tools/provisioner/src/providers/digitalocean.ts`
  - Operations: create/delete/rebuild Droplets, create/delete snapshots, get action status
  - Default droplet size: `s-2vcpu-4gb`, default image: `ubuntu-24-04-x64`
  - Auth: Bearer token via `DIGITALOCEAN_API_TOKEN` env var
  - No SDK; raw `fetch` calls wrapped in `DigitalOceanProvider` class implementing same `CloudProvider` interface
  - Active when `DEFAULT_PROVIDER=digitalocean` env var is set

**OpenClaw Gateway (per-user AI agent runtime):**
- Custom HTTP API running on user VPS instances
  - Used by: `tools/agent-client/src/openclaw/client.ts`
  - Endpoints called: `POST /v1/chat/completions` (OpenAI-compatible), `POST /tools/invoke`, `GET /health`
  - Version pinning: `OPENCLAW_IMAGE_TAG` env var (must not be `latest`; validated at startup)
  - Auth: per-request Bearer token provided by caller (API service passes `gatewayUrl` + `authToken`)
  - Interface contract: `GatewayClient` in `tools/agent-client/src/openclaw/interface.ts`
  - Timeout: configurable via `HEALTH_TIMEOUT_MS` (health probes), 30s default for chat/tool requests

## Data Storage

**Databases:**
- PostgreSQL (primary relational database)
  - Used by: `services/api/` (users table) and `tools/vault/` (credentials table)
  - Client: Drizzle ORM (`drizzle-orm` 0.38.0) with `postgres.js` 3.4.0 driver
  - Migrations: Drizzle Kit (`drizzle-kit generate`, `db:migrate`, `db:push` scripts)
  - API service schema: `services/api/src/db/schema.ts` (users table with `clerkId`, `email`, `name`)
  - Vault schema: `tools/vault/src/db/schema.ts` (credentials table with `userId`, `name`, `encryptedValue`; unique on `(userId, name)`)
  - Connection env var: `DATABASE_URL` (both API and vault use same var name, separate databases)

**File Storage:**
- Local filesystem only - no object storage integration detected

**Caching:**
- None detected

## Authentication & Identity

**Auth Provider:**
- Clerk (external SaaS)
  - Next.js frontend: `ClerkProvider` + `clerkMiddleware` protect all non-public routes; redirect unauthorized to `/unauthorized`
  - Fastify API: `clerkPlugin` validates JWTs on protected route scope; webhook route excluded (uses signature verification instead)
  - Internal tool auth: Shared secret Bearer token (`INTERNAL_AUTH_SECRET` / `AUTH_SECRET`) for API-to-tool HTTP calls
  - Webhook signature verification: `verifyWebhook` from `@clerk/fastify/webhooks` (uses `CLERK_WEBHOOK_SIGNING_SECRET`)

**Internal Service Auth:**
- Shared secret Bearer token pattern for hub-and-spoke tool calls
  - API service sends `Authorization: Bearer <INTERNAL_AUTH_SECRET>` to tools
  - Each tool validates this token in its auth middleware
  - Env var names: `INTERNAL_AUTH_SECRET` (vault, agent-client), `AUTH_SECRET` (provisioner)

## Encryption

**Credential Vault:**
- AES-256-GCM symmetric encryption via Node.js built-in `node:crypto`
  - Implementation: `tools/vault/src/crypto/aes-gcm.ts`
  - Key: `VAULT_MASTER_KEY` env var (must be 64 hex characters = 32 bytes; generate with `openssl rand -hex 32`)
  - Format: `base64(12-byte IV + ciphertext + 16-byte auth tag)`
  - Credentials stored encrypted in PostgreSQL; never returned as plaintext via list endpoints

## Monitoring & Observability

**Error Tracking:**
- None detected (no Sentry, Datadog, or similar)

**Logs:**
- Structured JSON via pino 9.0.0 across all tools and services
- Log level controlled per-service via `LOG_LEVEL` env var (default: `'info'`)
- Never use `console.log` in production code (project convention)

**Health Checks:**
- Every tool and service exposes `GET /health` (no auth required)
- Dockerfiles use `HEALTHCHECK` directives calling the health endpoint (provisioner Dockerfile has explicit HEALTHCHECK; others expose port only)
- Agent-client has two-layer health: VPS TCP probe + Gateway HTTP probe run in parallel

## CI/CD & Deployment

**Hosting:**
- Not explicitly configured in codebase (no cloud deployment config detected)

**CI Pipeline:**
- None detected (no GitHub Actions, CircleCI, etc. config found)

## Webhooks & Callbacks

**Incoming:**
- `POST /api/webhooks` in `services/api/src/routes/webhooks.ts`
  - Source: Clerk (user lifecycle events)
  - Events handled: `user.created`, `user.updated` (syncs user data to local PostgreSQL)
  - Unhandled events logged at debug level and ignored
  - Signature verified via `verifyWebhook` (HMAC via `CLERK_WEBHOOK_SIGNING_SECRET`)

**Outgoing:**
- None detected

## OpenAPI Specifications

Each tool ships a machine-readable OpenAPI 3.1.0 spec:
- `tools/provisioner/openapi.yaml` - Server/snapshot/job lifecycle CRUD
- `tools/vault/openapi.yaml` - Credential store CRUD
- `tools/agent-client/openapi.yaml` - Chat and tool invocation endpoints

Types can be generated from specs using `openapi-typescript` (devDependency at root):
```bash
bun run generate:types  # in tools/provisioner/
```

## Environment Configuration Summary

| Service/Tool | Required Env Vars |
|---|---|
| `services/api` | `DATABASE_URL`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`, `INTERNAL_AUTH_SECRET` |
| `services/web` | Clerk public key (via Next.js env conventions) |
| `tools/provisioner` | `HETZNER_API_TOKEN`, `AUTH_SECRET` |
| `tools/vault` | `DATABASE_URL`, `VAULT_MASTER_KEY`, `INTERNAL_AUTH_SECRET` |
| `tools/agent-client` | `OPENCLAW_IMAGE_TAG`, `INTERNAL_AUTH_SECRET` |

---

*Integration audit: 2026-02-23*
