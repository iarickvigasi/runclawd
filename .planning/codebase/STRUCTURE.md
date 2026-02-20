# Codebase Structure

**Analysis Date:** 2026-02-20

## Directory Layout

```
shikigami/                          # Monorepo root
├── shared/                         # Shared packages (no app logic)
│   ├── types/                      # @shikigami/types — Result<T>, ApiResponse<T>
│   │   └── src/
│   │       ├── result.ts           # Result<T> type, ok(), err() helpers
│   │       ├── envelope.ts         # ApiResponse<T>, successResponse(), errorResponse()
│   │       ├── index.ts            # Public barrel export
│   │       └── __tests__/
│   └── config/                     # @shikigami/config — Zod env loader
│       └── src/
│           ├── env.ts              # createEnvSchema(), loadEnv()
│           ├── index.ts            # Public barrel export
│           └── __tests__/
├── tools/                          # Single-purpose backend services (Hono)
│   ├── provisioner/                # @shikigami/provisioner — VPS lifecycle (port 4001)
│   │   ├── src/
│   │   │   ├── index.ts            # Hono app entry point, server startup
│   │   │   ├── env.ts              # Zod env schema + loadConfig()
│   │   │   ├── providers/
│   │   │   │   ├── interface.ts    # CloudProvider contract (stable API)
│   │   │   │   ├── hetzner.ts      # Hetzner Cloud implementation
│   │   │   │   └── digitalocean.ts # DigitalOcean implementation
│   │   │   ├── routes/
│   │   │   │   ├── health.ts       # GET /health
│   │   │   │   └── servers.ts      # POST/GET/DELETE /servers, /jobs, /snapshots
│   │   │   └── __tests__/
│   │   │       └── providers.test.ts
│   │   ├── Dockerfile
│   │   ├── openapi.yaml
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── README.md
│   │   └── CLAUDE.md               # Tool-specific agent guardrails
│   ├── vault/                      # @shikigami/vault — encrypted credential store (port 4002)
│   │   ├── src/
│   │   │   ├── index.ts            # Hono app entry point, DB init, server startup
│   │   │   ├── env.ts              # Zod env schema + loadVaultEnv()
│   │   │   ├── crypto/
│   │   │   │   └── aes-gcm.ts      # encrypt() / decrypt() using AES-256-GCM
│   │   │   ├── db/
│   │   │   │   ├── schema.ts       # Drizzle credentials table definition
│   │   │   │   └── migrate.ts      # runMigrations() — run before service start
│   │   │   ├── routes/
│   │   │   │   ├── health.ts       # GET /health
│   │   │   │   └── credentials.ts  # PUT/GET/DELETE /credentials/:userId/:name
│   │   │   └── __tests__/
│   │   │       ├── crypto.test.ts
│   │   │       └── credentials.test.ts
│   │   ├── Dockerfile
│   │   ├── openapi.yaml
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── README.md
│   │   └── CLAUDE.md
│   └── agent-client/               # @shikigami/agent-client — OpenClaw gateway proxy (port 4003)
│       ├── src/
│       │   ├── index.ts            # Hono app entry point, client setup, server startup
│       │   ├── env.ts              # Zod env schema + loadConfig()
│       │   ├── openclaw/
│       │   │   ├── interface.ts    # GatewayClient contract + shared types
│       │   │   ├── client.ts       # OpenClawClient implementation
│       │   │   └── health.ts       # checkGatewayHealth(), checkVpsHealth(), checkCombinedHealth()
│       │   ├── routes/
│       │   │   ├── health.ts       # GET /health
│       │   │   └── chat.ts         # POST /chat, POST /tools/invoke, GET /agents/:userId/health
│       │   └── __tests__/
│       │       ├── client.test.ts
│       │       └── health.test.ts
│       ├── Dockerfile
│       ├── openapi.yaml
│       ├── package.json
│       ├── tsconfig.json
│       ├── README.md
│       └── CLAUDE.md
├── services/                       # (planned) Deployable user-facing services
│   ├── api/                        # Fastify hub — orchestrates tool calls
│   └── web/                        # Next.js web client
├── docs/
│   └── adr/                        # Architecture Decision Records (currently empty)
├── .planning/                      # GSD planning artifacts (not committed source)
│   ├── codebase/                   # Codebase map documents
│   ├── phases/                     # Phase implementation plans
│   └── research/                   # Research notes
├── package.json                    # Workspace root — scripts, dev dependencies
├── tsconfig.json                   # Root TypeScript config with path aliases
├── biome.json                      # Linting and formatting config
├── vitest.config.ts                # Test runner config
├── bun.lock                        # Lockfile (committed)
├── CLAUDE.md                       # Global agent conventions
└── README.md                       # Project overview and architecture diagram
```

## Directory Purposes

**`shared/types/` (`@shikigami/types`):**
- Purpose: Cross-cutting type primitives and helper functions used by every package
- Contains: `Result<T>`, `ok()`, `err()`, `ApiResponse<T>`, `successResponse()`, `errorResponse()`
- Key files: `shared/types/src/result.ts`, `shared/types/src/envelope.ts`, `shared/types/src/index.ts`

**`shared/config/` (`@shikigami/config`):**
- Purpose: Typed environment variable loading with Zod validation
- Contains: `createEnvSchema()`, `loadEnv()` — fails fast if required vars are missing
- Key files: `shared/config/src/env.ts`, `shared/config/src/index.ts`

**`tools/provisioner/` (`@shikigami/provisioner`):**
- Purpose: VPS lifecycle management — create, delete, rebuild, snapshot servers on Hetzner/DigitalOcean
- Contains: CloudProvider abstraction, Hetzner and DigitalOcean implementations, REST routes
- Key files: `tools/provisioner/src/providers/interface.ts`, `tools/provisioner/src/routes/servers.ts`

**`tools/vault/` (`@shikigami/vault`):**
- Purpose: AES-256-GCM encrypted credential storage in PostgreSQL
- Contains: Crypto primitives, Drizzle ORM schema, credential CRUD routes
- Key files: `tools/vault/src/crypto/aes-gcm.ts`, `tools/vault/src/db/schema.ts`, `tools/vault/src/routes/credentials.ts`

**`tools/agent-client/` (`@shikigami/agent-client`):**
- Purpose: Proxy and abstraction layer for OpenClaw Gateway HTTP API on user VPS instances
- Contains: GatewayClient interface, OpenClawClient implementation, combined health checks
- Key files: `tools/agent-client/src/openclaw/interface.ts`, `tools/agent-client/src/openclaw/client.ts`, `tools/agent-client/src/openclaw/health.ts`

**`services/` (planned):**
- Purpose: Will contain the Fastify API hub (`services/api/`) and Next.js web client (`services/web/`)
- Currently: Directory referenced in workspace config but not yet on disk

## Key File Locations

**Entry Points:**
- `tools/provisioner/src/index.ts`: Provisioner HTTP server startup
- `tools/vault/src/index.ts`: Vault HTTP server startup
- `tools/agent-client/src/index.ts`: Agent-client HTTP server startup

**Stable Contracts (do not change signatures):**
- `tools/provisioner/src/providers/interface.ts`: `CloudProvider` interface — breaking change if modified
- `tools/agent-client/src/openclaw/interface.ts`: `GatewayClient` interface + `ChatMessage`, `GatewayHealth`, `VpsHealth` types

**Configuration:**
- `package.json`: Workspace definition, dev scripts
- `tsconfig.json`: Root TS config with `@shikigami/types` and `@shikigami/config` path aliases
- `biome.json`: Linting/formatting rules

**Database:**
- `tools/vault/src/db/schema.ts`: Drizzle ORM table definitions
- `tools/vault/src/db/migrate.ts`: Migration runner (run separately before vault starts)

**Testing:**
- `tools/provisioner/src/__tests__/providers.test.ts`: Provider unit tests (mocked fetch)
- `tools/vault/src/__tests__/crypto.test.ts`: AES-256-GCM round-trip tests
- `tools/vault/src/__tests__/credentials.test.ts`: Credential route tests (mocked Drizzle)
- `tools/agent-client/src/__tests__/client.test.ts`: OpenClawClient tests (mocked fetch)
- `tools/agent-client/src/__tests__/health.test.ts`: Health check tests (mocked fetch)

**OpenAPI Specs:**
- `tools/provisioner/openapi.yaml`: REST API contract for provisioner
- `tools/vault/openapi.yaml`: REST API contract for vault
- `tools/agent-client/openapi.yaml`: REST API contract for agent-client

## Naming Conventions

**Files:**
- `index.ts`: Entry point / barrel export for every package
- `env.ts`: Zod env schema and loader — one per tool/service
- `interface.ts`: TypeScript interface contract — used for provider/client abstractions
- `*.test.ts`: Test files — co-located in `src/__tests__/`
- `schema.ts`: Database schema (Drizzle) — one per tool with a DB
- `migrate.ts`: Migration runner — separate from main entry

**Directories:**
- `providers/`: Cloud provider implementations behind a shared interface
- `routes/`: Hono route handlers — one file per domain area
- `openclaw/`: OpenClaw-specific client code (in agent-client)
- `crypto/`: Cryptographic primitives (in vault)
- `db/`: Database schema and migration tooling (in vault)
- `__tests__/`: Test files, always inside `src/`

**Packages:**
- Workspace packages use scoped names: `@shikigami/types`, `@shikigami/config`, `@shikigami/provisioner`, `@shikigami/vault`, `@shikigami/agent-client`

## Where to Add New Code

**New Tool (e.g., `tools/dns-manager/`):**
- Create `tools/dns-manager/src/index.ts` — Hono server entry, follows same pattern as `tools/provisioner/src/index.ts`
- Create `tools/dns-manager/src/env.ts` — Zod env schema using `createEnvSchema()`/`loadEnv()`
- Create `tools/dns-manager/src/routes/health.ts` — unauthenticated `/health` endpoint
- Create `tools/dns-manager/src/routes/<domain>.ts` — route handlers
- Create `tools/dns-manager/Dockerfile` — using `oven/bun:1.3.9` (never `:latest`), expose new port
- Create `tools/dns-manager/openapi.yaml` — API contract
- Create `tools/dns-manager/package.json` — with `@shikigami/types` and `@shikigami/config` as dependencies
- Tests: `tools/dns-manager/src/__tests__/*.test.ts`

**New Route in Existing Tool:**
- Add handler to the relevant `routes/` file, or create a new `routes/<domain>.ts`
- Mount it in `src/index.ts` with `app.route('/', newRoute)`
- Route handlers get dependencies from Hono context (`c.get('provider')`) or closure injection
- Always return `successResponse(data)` or `errorResponse(code, message)`

**New Provider Implementation (provisioner):**
- Implement `CloudProvider` interface from `tools/provisioner/src/providers/interface.ts`
- Add a new `tools/provisioner/src/providers/<name>.ts`
- Add a case to `createProvider()` in `tools/provisioner/src/index.ts`
- Add the new `DEFAULT_PROVIDER` enum value to `tools/provisioner/src/env.ts`

**New Shared Type:**
- Add to `shared/types/src/` — create a new file or add to `envelope.ts`/`result.ts`
- Export from `shared/types/src/index.ts`

**New Shared Config Helper:**
- Add to `shared/config/src/env.ts`
- Export from `shared/config/src/index.ts`

**API Service (when building `services/api/`):**
- Use Fastify (not Hono — see CLAUDE.md)
- This is the hub: it calls tools via HTTP with `Authorization: Bearer <INTERNAL_AUTH_SECRET>`
- Never have tools call the API service or each other
- Env vars for tool URLs follow pattern: `PROVISIONER_URL`, `VAULT_URL`, `AGENT_CLIENT_URL`

## Special Directories

**`.planning/`:**
- Purpose: GSD planning artifacts — codebase maps, phase plans, research notes
- Generated: No (hand-written and AI-generated planning docs)
- Committed: Check `.gitignore` — typically not committed

**`node_modules/`:**
- Purpose: Bun workspace dependencies (root and per-package)
- Generated: Yes — via `bun install`
- Committed: No

**`docs/adr/`:**
- Purpose: Architecture Decision Records — documents key technical choices
- Generated: No
- Committed: Yes (currently empty, `.gitkeep` placeholder)

---

*Structure analysis: 2026-02-20*
