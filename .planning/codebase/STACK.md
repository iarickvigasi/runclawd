# Technology Stack

**Analysis Date:** 2026-02-20

## Languages

**Primary:**
- TypeScript 5.7 - All source code across every tool and shared package

**Secondary:**
- YAML - OpenAPI specs (`tools/*/openapi.yaml`)

## Runtime

**Environment:**
- Bun 1.3.9 - Primary runtime (pinned in all Dockerfiles via `oven/bun:1.3.9`)
- Never use Node.js directly; never use `bun <script>` — always `bun run <script>`

**Package Manager:**
- Bun workspaces (root `package.json` defines `workspaces: ["tools/*", "services/*", "shared/*"]`)
- Lockfile: `bun.lock` present at repo root

## Frameworks

**HTTP (all tools):**
- Hono 4.x - Lightweight HTTP framework used across all three tools
  - `tools/agent-client/src/index.ts`
  - `tools/provisioner/src/index.ts`
  - `tools/vault/src/index.ts`
- `@hono/zod-openapi` 0.18.x - OpenAPI schema integration with Hono

**Database ORM (vault only):**
- Drizzle ORM 0.38.x - Used only in `tools/vault/`
- `drizzle-kit` 0.30.x - Schema migration CLI (`db:generate`, `db:migrate`, `db:push`)

**Testing:**
- Vitest 3.x - Root `vitest.config.ts` runs tests across all workspace projects
  - Config: `/Users/iavi/Projects/Shikigami/vitest.config.ts`
  - Run: `bun run test` from repo root

**Build/Dev:**
- `openapi-typescript` 7.x - Generates TypeScript types from `openapi.yaml` specs
  - Used in provisioner: `bun run generate:types`
- Biome 2.x - Linting and formatting (replaces ESLint + Prettier)
  - Config: `/Users/iavi/Projects/Shikigami/biome.json`

## Key Dependencies

**Shared across all tools:**
- `@shikigami/types` (workspace) - `Result<T>` discriminated union, `ApiResponse<T>` envelope, `ok()`/`err()`/`successResponse()`/`errorResponse()` helpers
  - Source: `shared/types/src/result.ts`, `shared/types/src/envelope.ts`
- `@shikigami/config` (workspace) - Zod-validated env loader (`createEnvSchema`, `loadEnv`)
  - Source: `shared/config/src/env.ts`
- `zod` 3.24.x - Schema validation (env config, request bodies)
- `pino` 9.x - Structured JSON logging (all tools)
- `openapi-fetch` 0.13.x - Typed HTTP client generated from OpenAPI specs

**Vault-specific:**
- `drizzle-orm` 0.38.x - ORM and query builder
- `postgres` 3.4.x - PostgreSQL driver (`postgres.js`)
- Node.js built-in `node:crypto` - AES-256-GCM encryption (no external crypto library)

## TypeScript Configuration

**Compiler options** (`/Users/iavi/Projects/Shikigami/tsconfig.json`):
- `strict: true` — strict mode enabled
- `target: ESNext`, `module: ESNext`, `moduleResolution: Bundler`
- `isolatedModules: true`
- `noEmit: true` (typecheck only; Bun runs TypeScript directly)
- Path aliases: `@shikigami/types` → `./shared/types/src`, `@shikigami/config` → `./shared/config/src`

## Code Style Configuration

**Biome** (`/Users/iavi/Projects/Shikigami/biome.json`):
- `indentStyle: space`, `indentWidth: 2`
- `quoteStyle: single`
- `semicolons: always`
- Import organizing: enabled
- Linter: recommended rules enabled

## Configuration

**Environment:**
- 12-factor style: environment variables only, no config files
- Zod-validated at startup via `@shikigami/config` — fails fast on missing/invalid vars
- Each tool defines its own Zod schema in `src/env.ts`

| Tool | Port | Required Env Vars |
|------|------|-------------------|
| provisioner | 4001 | `HETZNER_API_TOKEN`, `AUTH_SECRET` |
| vault | 4002 | `DATABASE_URL`, `VAULT_MASTER_KEY`, `INTERNAL_AUTH_SECRET` |
| agent-client | 4003 | `OPENCLAW_IMAGE_TAG`, `INTERNAL_AUTH_SECRET` |

**Build:**
- No build step — Bun runs TypeScript source directly
- Docker images use `bun run src/index.ts` directly (no transpile step)

## Platform Requirements

**Development:**
- Bun 1.3.9+ runtime
- No Node.js required
- PostgreSQL instance (for vault)

**Production:**
- Docker containers per tool (each has its own Dockerfile)
- Base image: `oven/bun:1.3.9` (pinned, never `:latest`)
- No Docker Compose file exists yet (planned)

---

*Stack analysis: 2026-02-20*
