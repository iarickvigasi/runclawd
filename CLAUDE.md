# Shikigami - Global Conventions

## Project Overview

Shikigami is a personal AI operating system built on OpenClaw. Each user gets a provisioned VM with a full OS, and through conversation, an AI agent self-configures with tools, integrations, personality, and workflows.

## Runtime and Language

- **Runtime:** Bun (never Node.js directly)
- **Language:** TypeScript with strict mode enabled throughout
- **Package manager:** Bun workspaces (never npm or yarn)
- **Always use `bun run <script>`** not `bun <script>` to avoid Bun built-in behavior (e.g., `bun run test` not `bun test`)

## Monorepo Layout

```
tools/*     - Single-purpose utilities (provisioner, vault, agent-client)
services/*  - Deployable processes (api, web)
shared/*    - Common types and config packages
```

- Each tool does one job well (Unix philosophy)
- Tools never call each other -- only the API service orchestrates tool calls (hub-and-spoke)
- Each tool has its own Dockerfile, /health endpoint, and OpenAPI spec

## Error Handling

- **Always use the Result pattern** from `@shikigami/types`
- Functions return `Result<T>` = `{ ok: true, data: T } | { ok: false, error: { code, message } }`
- **Never throw exceptions** for expected errors -- only for truly unexpected runtime failures
- Use `ok(data)` and `err(code, message)` helpers

## API Responses

- All HTTP responses use the unified envelope from `@shikigami/types`
- Format: `{ ok: boolean, data?: T, error?: { code: string, message: string } }`
- Use `successResponse(data)` and `errorResponse(code, message)` helpers

## Configuration

- **12-factor style:** Environment variables only, no config files
- **Zod-validated** via `@shikigami/config` -- typed env reader that fails fast on missing vars
- Use `createEnvSchema()` and `loadEnv()` from `@shikigami/config`

## Logging

- **Structured JSON** via pino across all tools and services
- Never use `console.log` in production code

## Testing

- **Framework:** Vitest (run from root with `bun run test`)
- Tests live in `src/__tests__/` within each package
- Test files named `*.test.ts`

## Linting and Formatting

- **Tool:** Biome (`bun run lint`, `bun run format`)
- Single quotes, semicolons always, 2-space indent
- Import organizing enabled

## HTTP Framework

- **Tools:** Hono (lightweight, Bun-native)
- **API service:** Fastify

## Inter-Service Communication

- Internal HTTP APIs between services
- Shared secret Bearer token for authentication
- Environment variables for service discovery
- Hub-and-spoke: only the API service calls tools, tools never call each other

## Docker

- Each tool has its own Dockerfile
- **Never use `:latest`** Docker tags -- always pin versions
- Docker Compose for local dev orchestration

## Key Packages

- `@shikigami/types` - Result<T> pattern, API response envelope
- `@shikigami/config` - Typed env reader with Zod validation

## Commands

```bash
bun install        # Install all workspace dependencies
bun run test       # Run all tests across workspaces
bun run lint       # Lint all packages
bun run lint:fix   # Auto-fix lint issues
bun run format     # Format all packages
bun run typecheck  # TypeScript type checking
```
