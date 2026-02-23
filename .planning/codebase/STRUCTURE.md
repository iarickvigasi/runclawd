# Codebase Structure

**Analysis Date:** 2026-02-23

## Directory Layout

```
shikigami/                          # Bun workspace root
├── services/
│   ├── api/                        # Fastify API hub (port 4010)
│   │   └── src/
│   │       ├── index.ts            # Server entry, route registration, shutdown
│   │       ├── env.ts              # Zod env schema for API service
│   │       ├── db/
│   │       │   ├── client.ts       # Drizzle + postgres.js setup
│   │       │   ├── schema.ts       # users table definition
│   │       │   └── migrate.ts      # Migration runner script
│   │       ├── routes/
│   │       │   ├── health.ts       # GET /health (no auth)
│   │       │   ├── users.ts        # GET /api/users/me (Clerk-protected)
│   │       │   └── webhooks.ts     # POST /api/webhooks (signature-verified)
│   │       └── __tests__/
│   │           ├── users.test.ts
│   │           └── webhooks.test.ts
│   └── web/                        # Next.js frontend
│       └── src/
│           ├── middleware.ts        # Clerk session guard, route protection
│           └── app/                # Next.js App Router
│               ├── layout.tsx      # Root layout, ClerkProvider wrapper
│               ├── page.tsx        # Home page (/)
│               ├── dashboard/
│               │   └── page.tsx    # Dashboard (/dashboard) — Clerk-protected
│               ├── sign-in/[[...sign-in]]/  # Clerk sign-in UI
│               ├── sign-up/[[...sign-up]]/  # Clerk sign-up UI
│               └── unauthorized/
│                   └── page.tsx    # Redirect target for unauthenticated users
├── tools/
│   ├── provisioner/                # Hono VPS lifecycle tool (port 4001)
│   │   └── src/
│   │       ├── index.ts            # Hono entry, provider selection, auth middleware
│   │       ├── env.ts              # Zod env schema
│   │       ├── providers/
│   │       │   ├── interface.ts    # CloudProvider contract (DO NOT change shape)
│   │       │   ├── hetzner.ts      # Hetzner Cloud API implementation
│   │       │   └── digitalocean.ts # DigitalOcean API implementation
│   │       ├── routes/
│   │       │   ├── health.ts       # GET /health
│   │       │   └── servers.ts      # All server/snapshot/job routes
│   │       └── __tests__/
│   │           └── providers.test.ts
│   ├── vault/                      # Hono credential encryption tool (port 4002)
│   │   └── src/
│   │       ├── index.ts            # Hono entry, master key validation, auth middleware
│   │       ├── env.ts              # Zod env schema
│   │       ├── crypto/
│   │       │   └── aes-gcm.ts      # encrypt/decrypt (AES-256-GCM)
│   │       ├── db/
│   │       │   ├── schema.ts       # credentials table definition
│   │       │   └── migrate.ts      # Migration runner
│   │       ├── routes/
│   │       │   ├── health.ts       # GET /health
│   │       │   └── credentials.ts  # PUT/GET/DELETE /credentials/:userId/:name
│   │       └── __tests__/
│   └── agent-client/               # Hono OpenClaw Gateway proxy (port 4003)
│       └── src/
│           ├── index.ts            # Hono entry, version pin enforcement
│           ├── env.ts              # Zod env schema
│           ├── openclaw/
│           │   ├── interface.ts    # GatewayClient contract (DO NOT change shape)
│           │   ├── client.ts       # OpenClawClient HTTP implementation
│           │   └── health.ts       # Combined VPS + Gateway health check
│           ├── routes/
│           │   ├── health.ts       # GET /health (includes pinned version)
│           │   └── chat.ts         # POST /chat, POST /tools/invoke, GET /agents/:userId/health
│           └── __tests__/
├── shared/
│   ├── types/                      # @shikigami/types
│   │   └── src/
│   │       ├── index.ts            # Re-exports everything
│   │       ├── result.ts           # Result<T>, ok(), err()
│   │       └── envelope.ts         # ApiResponse<T>, successResponse(), errorResponse()
│   ├── config/                     # @shikigami/config
│   │   └── src/
│   │       ├── index.ts
│   │       └── env.ts              # createEnvSchema(), loadEnv()
│   └── auth/                       # @shikigami/auth
│       └── src/
│           ├── index.ts
│           ├── fastify.ts          # Clerk re-exports for Fastify
│           ├── nextjs.ts           # Clerk re-exports for Next.js
│           └── types.ts            # AuthUser, AuthSession interfaces
├── docs/
│   └── adr/                        # Architecture Decision Records (empty placeholder)
├── package.json                    # Bun workspace root, dev tooling scripts
├── tsconfig.json                   # Root TypeScript config with @shikigami/* path aliases
├── biome.json                      # Biome linting/formatting config
├── vitest.config.ts                # Vitest root config
├── bun.lock                        # Bun lockfile
└── CLAUDE.md                       # Global conventions for Claude agents
```

## Directory Purposes

**`services/api/src/`:**
- Purpose: The API hub — the only service that calls tools, handles Clerk JWT auth, owns the users table
- Contains: Fastify route handlers, Drizzle DB client + schema, Zod env config
- Key files: `services/api/src/index.ts`, `services/api/src/routes/`, `services/api/src/db/`

**`services/web/src/`:**
- Purpose: Next.js App Router frontend with Clerk session auth
- Contains: App Router pages, global layout, Next.js middleware for route protection
- Key files: `services/web/src/middleware.ts`, `services/web/src/app/layout.tsx`

**`tools/provisioner/src/`:**
- Purpose: Stateless VPS lifecycle management — create, delete, rebuild, snapshot, poll jobs
- Contains: Hono routes, abstract CloudProvider interface, Hetzner + DigitalOcean implementations
- Key files: `tools/provisioner/src/providers/interface.ts` (contract), `tools/provisioner/src/routes/servers.ts`

**`tools/vault/src/`:**
- Purpose: AES-256-GCM credential encryption with PostgreSQL persistence
- Contains: Hono routes, AES-GCM crypto module, Drizzle schema for credentials
- Key files: `tools/vault/src/crypto/aes-gcm.ts`, `tools/vault/src/routes/credentials.ts`

**`tools/agent-client/src/`:**
- Purpose: Stateless proxy to per-user OpenClaw Gateways; enforces pinned image version
- Contains: Hono routes, GatewayClient interface + OpenClawClient implementation, health checker
- Key files: `tools/agent-client/src/openclaw/interface.ts` (contract), `tools/agent-client/src/openclaw/client.ts`

**`shared/types/src/`:**
- Purpose: Core type primitives shared across all services and tools
- Key exports: `Result<T>`, `ok()`, `err()`, `ApiResponse<T>`, `successResponse()`, `errorResponse()`

**`shared/config/src/`:**
- Purpose: Typed, fail-fast environment variable loading
- Key exports: `createEnvSchema()`, `loadEnv()`

**`shared/auth/src/`:**
- Purpose: Thin re-export wrappers for Clerk SDKs, enabling consistent import paths
- Import paths: `@shikigami/auth/fastify` for Fastify, `@shikigami/auth/nextjs` for Next.js

## Key File Locations

**Entry Points (per service/tool):**
- `services/api/src/index.ts` — Fastify server startup
- `services/web/src/app/layout.tsx` — Next.js root layout
- `services/web/src/middleware.ts` — Next.js request middleware
- `tools/provisioner/src/index.ts` — Provisioner Hono server startup
- `tools/vault/src/index.ts` — Vault Hono server startup
- `tools/agent-client/src/index.ts` — Agent-client Hono server startup

**Configuration (per service/tool):**
- `services/api/src/env.ts` — API service env schema (PORT 4010, DATABASE_URL, CLERK_*, INTERNAL_AUTH_SECRET)
- `tools/provisioner/src/env.ts` — Provisioner env schema (PORT 4001, HETZNER_API_TOKEN, AUTH_SECRET)
- `tools/vault/src/env.ts` — Vault env schema (PORT 4002, DATABASE_URL, VAULT_MASTER_KEY, INTERNAL_AUTH_SECRET)
- `tools/agent-client/src/env.ts` — Agent-client env schema (PORT 4003, OPENCLAW_IMAGE_TAG, INTERNAL_AUTH_SECRET)

**Shared Type Contracts (do not change shapes):**
- `shared/types/src/result.ts` — Result<T> pattern
- `shared/types/src/envelope.ts` — HTTP response envelope
- `tools/provisioner/src/providers/interface.ts` — CloudProvider contract
- `tools/agent-client/src/openclaw/interface.ts` — GatewayClient contract

**Database Schemas:**
- `services/api/src/db/schema.ts` — `users` table (id, clerkId, email, name, createdAt, updatedAt)
- `tools/vault/src/db/schema.ts` — `credentials` table (id, userId, name, encryptedValue, createdAt, updatedAt)

**Tests:**
- `services/api/src/__tests__/users.test.ts`
- `services/api/src/__tests__/webhooks.test.ts`
- `tools/provisioner/src/__tests__/providers.test.ts`
- `tools/vault/src/__tests__/` (directory present)
- `tools/agent-client/src/__tests__/` (directory present)

## Naming Conventions

**Files:**
- TypeScript source: `camelCase.ts` (e.g., `aes-gcm.ts`, `client.ts`, `schema.ts`)
- Test files: `*.test.ts` co-located under `src/__tests__/`
- Entry point: always `index.ts`
- Config: always `env.ts` within each package's `src/`

**Directories:**
- Route handlers go in `src/routes/`
- Provider/client abstractions go in a named subdirectory: `src/providers/` or `src/openclaw/`
- Database code (schema, migrations) goes in `src/db/`
- Crypto utilities go in `src/crypto/`
- Tests go in `src/__tests__/`

**Packages:**
- Workspace packages named `@shikigami/<name>` (e.g., `@shikigami/types`, `@shikigami/api`)
- Tool packages: lowercase, hyphenated (e.g., `agent-client`, `provisioner`)

## Where to Add New Code

**New API Route (in API service):**
- Route handler: `services/api/src/routes/<domain>.ts`
- Register in: `services/api/src/index.ts` — add to either the public scope, webhook scope, or `protectedScope`
- Tests: `services/api/src/__tests__/<domain>.test.ts`

**New Tool (new microservice):**
- Create directory: `tools/<tool-name>/`
- Required files: `src/index.ts`, `src/env.ts`, `package.json`
- Entry pattern: Hono app with bearer auth middleware, `/health` route with no auth
- Must have its own Dockerfile
- Should expose an OpenAPI spec

**New Provider (cloud provider in provisioner):**
- Implement: `tools/provisioner/src/providers/<provider-name>.ts` implementing `CloudProvider` from `interface.ts`
- Register in: `tools/provisioner/src/index.ts` `createProvider()` switch statement
- All methods must return `Result<T>` — never throw

**New Next.js Page:**
- File: `services/web/src/app/<route>/page.tsx`
- If protected: middleware auto-guards based on `isPublicRoute` matcher in `services/web/src/middleware.ts`
- Public routes must be added to the `isPublicRoute` matcher

**New Shared Type:**
- Add to: `shared/types/src/` (new file or extend existing)
- Export from: `shared/types/src/index.ts`

**New Environment Variable:**
- Add to the relevant `src/env.ts` Zod schema in the service/tool that needs it
- Use `z.string()` for secrets, `z.coerce.number()` for ports, `.default(value)` for optional vars

## Special Directories

**`.planning/`:**
- Purpose: Project planning documents, codebase maps, phase plans
- Generated: No (human/agent authored)
- Committed: Yes (except bak files)

**`docs/adr/`:**
- Purpose: Architecture Decision Records — currently empty placeholder
- Generated: No
- Committed: Yes

**`node_modules/`:**
- Purpose: Bun workspace dependencies (root + per-package)
- Generated: Yes (`bun install`)
- Committed: No

**`shared/*/tsconfig.tsbuildinfo`:**
- Purpose: TypeScript incremental build cache
- Generated: Yes
- Committed: No (listed in git status as untracked)

---

*Structure analysis: 2026-02-23*
