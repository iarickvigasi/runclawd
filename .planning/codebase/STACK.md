# Technology Stack

**Analysis Date:** 2026-02-23

## Languages

**Primary:**
- TypeScript 5.7 - All source code across every package (strict mode enabled)

**Secondary:**
- YAML - OpenAPI specs (`tools/*/openapi.yaml`)
- TSX - React components in `services/web/src/`

## Runtime

**Environment:**
- Bun 1.3.9 (pinned in all Dockerfiles via `oven/bun:1.3.9`)
- Never use Node.js directly; Bun is the sole runtime for all packages

**Package Manager:**
- Bun workspaces (`bun install`, `bun run <script>`)
- Lockfile: `bun.lock` present at repo root

## Frameworks

**Core (HTTP - API service):**
- Fastify 5.2.0 - Primary API service HTTP server (`services/api/`)
- Hono 4.0.0 + `@hono/zod-openapi` 0.18.0 - All tool HTTP servers (`tools/*/`)

**Frontend:**
- Next.js 15.0.0 - Web frontend (`services/web/`)
- React 19.0.0 + React DOM 19.0.0 - UI layer

**Database ORM:**
- Drizzle ORM 0.38.0 - Used in `services/api/` and `tools/vault/`
- drizzle-kit 0.30.0 - Migration CLI (devDependency)

**Testing:**
- Vitest 3.0.0 - Test runner (configured at root `vitest.config.ts`, runs across all workspaces)

**Build/Dev:**
- Biome 2.0.0 - Linting and formatting (single tool replacing ESLint + Prettier)
- `openapi-typescript` 7.0.0 - Generates TypeScript types from OpenAPI specs

## Key Dependencies

**Critical:**
- `@shikigami/types` (workspace) - `Result<T>` pattern, API response envelope helpers (`ok`, `err`, `successResponse`, `errorResponse`)
- `@shikigami/config` (workspace) - Zod-validated env loader (`createEnvSchema`, `loadEnv`)
- `@shikigami/auth` (workspace) - Clerk auth wrappers for Fastify and Next.js
- `zod` 3.24.0 - Schema validation; present in every package
- `pino` 9.0.0 - Structured JSON logging; present in all tools and services

**Infrastructure:**
- `postgres` 3.4.0 - PostgreSQL driver (used with Drizzle in `services/api/` and `tools/vault/`)
- `openapi-fetch` 0.13.0 - Type-safe HTTP client for inter-tool calls (`tools/agent-client/`, `tools/provisioner/`)
- `dotenv` 16.4.0 - `.env` file loading in `@shikigami/config`
- `svix` 1.60.0 - Clerk webhook signature verification in `services/api/`

**Auth:**
- `@clerk/backend` 1.27.0 - Server-side Clerk SDK
- `@clerk/fastify` 2.6.0 - Fastify plugin for Clerk JWT validation
- `@clerk/nextjs` 6.38.0 - Next.js middleware and components for Clerk

## Configuration

**Environment:**
- 12-factor style: environment variables only, no config files with secrets
- Every package defines a Zod schema in its local `src/env.ts` file
- `@shikigami/config`'s `createEnvSchema` + `loadEnv` validates at startup and fails fast
- `.env` file support via `dotenv` (loaded by `@shikigami/config`)
- No `.env` file detected at repo root (not committed)

**Build:**
- `tsconfig.json` at root; each package has its own extending it
- `biome.json` at root (covers all packages, excludes `node_modules`, `dist`, `coverage`, `.planning`)
- `vitest.config.ts` at root pointing to `tools/*`, `services/*`, `shared/*` projects
- Drizzle config per service: `services/api/drizzle.config.ts`; vault uses `drizzle-kit` CLI directly

## TypeScript Path Aliases

Defined in root `tsconfig.json`:
```json
"@shikigami/types"     → shared/types/src
"@shikigami/config"    → shared/config/src
"@shikigami/auth"      → shared/auth/src
"@shikigami/auth/nextjs" → shared/auth/src/nextjs
"@shikigami/auth/fastify" → shared/auth/src/fastify
```

## Platform Requirements

**Development:**
- Bun 1.3.9+
- PostgreSQL (for `services/api` and `tools/vault`)
- All dependencies via `bun install`

**Production:**
- Docker image: `oven/bun:1.3.9` (pinned, never `:latest`)
- Tools run as standalone containers; each tool has its own `Dockerfile`
- No Docker Compose file detected (tools have individual Dockerfiles only)
- Tool ports: provisioner=4001, vault=4002, agent-client=4003, API=4010

## Module System

- All packages: `"type": "module"` (ESM throughout)
- Imports use `.js` extension for compiled output compatibility
- `moduleResolution: "Bundler"` in tsconfig (Bun-native)

---

*Stack analysis: 2026-02-23*
