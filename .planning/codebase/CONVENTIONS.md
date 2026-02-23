# Coding Conventions

**Analysis Date:** 2026-02-23

## Naming Patterns

**Files:**
- `kebab-case` for all source files: `aes-gcm.ts`, `agent-client`, `drizzle.config.ts`
- Test files use `*.test.ts` suffix: `credentials.test.ts`, `providers.test.ts`
- Route files named after the resource they serve: `users.ts`, `health.ts`, `webhooks.ts`
- Entry point is always `src/index.ts`
- Environment config module always `src/env.ts`

**Functions:**
- `camelCase` for all functions: `loadVaultEnv()`, `createMockDb()`, `buildApp()`
- Named exports for route modules, not default exports: `export async function userRoutes(...)`
- Env loader functions named `load[Service]Env()` per package: `loadApiEnv()`, `loadVaultEnv()`
- Helper constructors named `create[Thing]()`: `createMockDb()`, `createTestApp()`
- Factory/builder test helpers named `build[Thing]()`: `buildApp()`

**Variables:**
- `camelCase` for all variables and parameters
- Destructure immediately when extracting from objects: `const { userId, name } = c.req.param();`
- Typed `const` used for constants: `const ALGORITHM = 'aes-256-gcm';`

**Types and Interfaces:**
- `PascalCase` for all interfaces and types: `AuthUser`, `GatewayConfig`, `ServerSpec`
- Interface names describe the shape (not `I`-prefixed): `CloudProvider`, `GatewayClient`
- Route options interfaces named `[Route]RouteOptions`: `UserRouteOptions`, `WebhookRouteOptions`
- Hono env type named `Env` with `Variables` key for context injection
- Exported type alias for inferred Zod schema: `export type Env = z.infer<typeof envSchema>;`

**Error Codes:**
- `SCREAMING_SNAKE_CASE` strings for all error codes: `'AUTH_UNAUTHENTICATED'`, `'CREDENTIAL_NOT_FOUND'`, `'GATEWAY_ERROR'`, `'PROVIDER_UNREACHABLE'`
- Codes are namespaced by domain: `AUTH_*`, `GATEWAY_*`, `PROVIDER_*`, `WEBHOOK_*`, `CREDENTIAL_*`

## Code Style

**Formatting (Biome 2.4.3):**
- Config: `/Users/iavi/Projects/Shikigami/biome.json`
- 2-space indent (`indentStyle: "space"`, `indentWidth: 2`)
- Single quotes for strings (`quoteStyle: "single"`)
- Semicolons always (`semicolons: "always"`)
- Import organizing enabled (`organizeImports: "on"`)

**Linting:**
- Biome recommended rules (`"recommended": true`)
- No ESLint — Biome is the sole linter and formatter
- Run: `bun run lint` / `bun run lint:fix`

**TypeScript:**
- Config: `/Users/iavi/Projects/Shikigami/tsconfig.json`
- `strict: true` enforced globally
- `ESNext` target and module format
- `isolatedModules: true`
- No `any` casting except for intentional framework adapter bridging (e.g., `as never` when passing mock DB to typed Fastify plugin)

## Import Organization

**Order (managed by Biome `organizeImports`):**
1. Node built-ins: `import { randomBytes } from 'node:crypto';`
2. External packages: `import Fastify from 'fastify';`
3. Workspace packages: `import { err, ok } from '@shikigami/types';`
4. Local relative: `import { credentialRoutes } from '../routes/credentials.js';`

**Path Aliases (tsconfig paths):**
- `@shikigami/types` → `shared/types/src`
- `@shikigami/config` → `shared/config/src`
- `@shikigami/auth` → `shared/auth/src`
- `@shikigami/auth/nextjs` → `shared/auth/src/nextjs`
- `@shikigami/auth/fastify` → `shared/auth/src/fastify`

**File Extensions:**
- All relative imports use `.js` extension (ESM-compatible): `import { users } from '../db/schema.js';`
- This is required even though files are `.ts` — Bun/ESM resolution rule

**Type-only imports:**
- Use `import type` for type-only imports: `import type { FastifyInstance } from 'fastify';`

## Error Handling

**The Result Pattern (mandatory):**
All business logic functions return `Result<T>` from `@shikigami/types`. Never throw for expected errors.

```typescript
// Pattern in src: return Result<T>, never throw
export function encrypt(plaintext: string, key: Buffer): Result<string> {
  try {
    // ... crypto operations
    return ok(combined.toString('base64'));
  } catch (e) {
    return err('ENCRYPTION_FAILED', (e as Error).message);
  }
}

// Callers check .ok before using .data
const result = await provider.createServer(spec);
if (!result.ok) {
  return c.json(errorResponse(result.error.code, result.error.message), 500);
}
return c.json(successResponse(result.data), 202);
```

**Exception handling boundary:**
- Third-party calls (Clerk webhook verification, JSON parsing) use `try/catch` at the route handler level
- Caught exceptions are converted to error HTTP responses with `errorResponse()`
- Never propagate exceptions through business logic layers

**HTTP error responses:**
All HTTP error responses use `errorResponse(code, message)` from `@shikigami/types`:
```typescript
return reply.status(401).send(errorResponse('AUTH_UNAUTHENTICATED', 'Not authenticated'));
```

**Success responses:**
All HTTP success responses use `successResponse(data)` from `@shikigami/types`:
```typescript
return reply.send(successResponse(existing[0]));
```

**Exception for config validation:**
Environment validation (`loadEnv()`) throws on startup — fail fast is intentional for missing config.

## Logging

**Framework:** pino (`pino` package, structured JSON)

**Setup pattern (each tool/service):**
```typescript
const logger = pino({
  level: env.LOG_LEVEL,
  name: 'vault',   // service name for log filtering
});
```

**Fastify:** Pass pino logger directly to Fastify constructor: `Fastify({ logger })`

**Fastify route logging:** Use `fastify.log` not `logger` in route handlers:
```typescript
fastify.log.info({ clerkId }, 'User created via webhook');
fastify.log.warn({ error: e.message }, 'Webhook verification failed');
fastify.log.debug({ eventType }, 'Unhandled webhook event type');
```

**Hono/tool logging:** Use standalone pino logger — pass to middleware or inject via context.

**Rules:**
- Never use `console.log` in any production code
- Log at appropriate levels: `info` for state changes, `warn` for handled failures, `debug` for verbose tracing
- Always log structured objects as first arg: `logger.info({ clerkId }, 'message')`
- Never log plaintext secrets or credential values

## Comments

**When to Comment:**
- JSDoc on all exported interfaces, types, and functions
- Inline comments for non-obvious business logic: race condition handling, security decisions
- Avoid comments that just restate what the code does

**JSDoc style:**
```typescript
/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns base64(iv + ciphertext + authTag).
 * Never throws -- returns Result<string>.
 */
export function encrypt(plaintext: string, key: Buffer): Result<string>
```

**Inline annotation pattern:**
```typescript
// On-demand user creation: webhook hasn't arrived yet (race condition)
// Insert a minimal record -- the webhook will upsert with full data when it arrives
```

## Function Design

**Size:** Functions are kept short and focused on a single concern. Route handlers are typically 20-40 lines.

**Parameters:** Use typed parameter interfaces for route options passed to Fastify plugins:
```typescript
interface UserRouteOptions {
  db: PostgresJsDatabase<typeof schema>;
}
export async function userRoutes(fastify: FastifyInstance, opts: UserRouteOptions)
```

**Async:** All I/O operations use `async/await`. No raw Promise chains.

**Return types:** Always explicit on exported/public functions, especially those returning `Result<T>`.

## Module Design

**Exports:**
- Named exports only; no default exports except in Bun server entry files (`export default { port, fetch }`)
- Route modules export their router/handler function: `export { credentialRoutes }`, `export async function userRoutes`
- Shared packages re-export from `src/index.ts` barrel

**Barrel files:**
- Workspace packages expose a single `src/index.ts` barrel: `shared/types/src/index.ts`, `shared/config/src/index.ts`
- Tools do NOT use barrel re-exports — routes are imported directly

**Dependency injection:**
- Fastify: Pass dependencies (db, env) as plugin options (`opts: RouteOptions`)
- Hono: Inject dependencies via context middleware (`c.set('db', db)`) then read in handlers (`c.get('db')`)

## Configuration Pattern

**Every tool/service has `src/env.ts`:**
```typescript
const envSchema = createEnvSchema(z.object({
  PORT: z.coerce.number().default(4002),
  DATABASE_URL: z.string(),
  // ...
}));

export type Env = z.infer<typeof envSchema>;
export function loadVaultEnv(env?: Record<string, string | undefined>): Env {
  return loadEnv(envSchema, env);
}
```

- `z.coerce.number()` for numeric env vars (all env vars are strings)
- `.default()` for optional vars with sensible defaults
- `z.string()` for required vars (no default — will throw if missing)
- Always export the inferred `Env` type for use in the service

---

*Convention analysis: 2026-02-23*
