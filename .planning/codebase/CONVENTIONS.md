# Coding Conventions

**Analysis Date:** 2026-02-20

## Naming Patterns

**Files:**
- kebab-case for all source files: `aes-gcm.ts`, `credentials.ts`, `agent-client`
- Test files use `.test.ts` suffix: `result.test.ts`, `crypto.test.ts`
- Entry point is always `index.ts`
- Environment config is always `env.ts` in each package

**Functions:**
- camelCase for functions: `createServer`, `loadVaultEnv`, `checkGatewayHealth`
- Factory functions prefixed with `create`: `createEnvSchema`, `createTestApp`, `createSimpleMockDb`
- Loader functions prefixed with `load`: `loadEnv`, `loadVaultEnv`, `loadConfig`
- Boolean-returning functions prefixed with `check` or use predicates on `result.ok`

**Variables:**
- camelCase throughout: `masterKey`, `encryptedValue`, `gatewayUrl`
- Constants in SCREAMING_SNAKE_CASE only at module level for true constants: `ALGORITHM`, `IV_LENGTH`, `TAG_LENGTH`

**Types and Interfaces:**
- PascalCase for interfaces and types: `ServerSpec`, `GatewayConfig`, `CloudProvider`, `Result`
- Interface preferred over `type` for object shapes: `interface ServerInfo`, `interface CloudProvider`
- `type` used for union/discriminated unions: `type Result<T> = ...`
- Provider-local response types declared inline with `type` inside method bodies: `type HetznerCreateResponse = { ... }`

**Error Codes:**
- SCREAMING_SNAKE_CASE strings: `'CREDENTIAL_NOT_FOUND'`, `'PROVIDER_ERROR'`, `'GATEWAY_UNREACHABLE'`, `'AUTH_FAILED'`, `'DECRYPTION_FAILED'`

## Code Style

**Formatting:**
- Tool: Biome 2.x (`biome.json`)
- Indent: 2 spaces
- Quotes: single quotes for JavaScript/TypeScript
- Semicolons: always required
- Import organizing: enabled (Biome assist)

**Linting:**
- Biome recommended ruleset, no custom overrides
- Run: `bun run lint` / `bun run lint:fix`

**TypeScript:**
- Strict mode enabled globally (`tsconfig.json`)
- `target: ESNext`, `module: ESNext`, `moduleResolution: Bundler`
- `isolatedModules: true` — no const enums or namespace merging
- `declaration: true`, `declarationMap: true` — all packages emit types
- No `any` in production code — cast through specific unknown paths: `(e as Error).message`

## Import Organization

**Order (enforced by Biome):**
1. Node built-ins: `import { randomBytes } from 'node:crypto';`
2. External packages: `import { Hono } from 'hono';`, `import pino from 'pino';`
3. Internal workspace packages: `import { ok, err } from '@shikigami/types';`
4. Local relative imports: `import { credentialRoutes } from './routes/credentials.js';`

**Extensions:**
- Always include `.js` extension on relative imports (ESM-compatible): `from './env.js'`, `from '../crypto/aes-gcm.js'`

**Path Aliases:**
- `@shikigami/types` → `./shared/types/src` (root tsconfig paths)
- `@shikigami/config` → `./shared/config/src` (root tsconfig paths)

**Type-only imports:**
- Use `import type` for interface/type imports that are not used at runtime:
  ```typescript
  import type { CloudProvider } from '../providers/interface.js';
  import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
  ```

## Error Handling

**The Result Pattern — mandatory everywhere:**
All public functions return `Result<T>` from `@shikigami/types`. Never throw for expected errors.

```typescript
// Correct — function returns Result<T>
export function encrypt(plaintext: string, key: Buffer): Result<string> {
  try {
    // ...
    return ok(combined.toString('base64'));
  } catch (e) {
    return err('ENCRYPTION_FAILED', (e as Error).message);
  }
}

// Correct — caller checks result before using data
const result = await provider.createServer(spec);
if (!result.ok) {
  return c.json(errorResponse(result.error.code, result.error.message), 500);
}
return c.json(successResponse(result.data), 202);
```

**Propagating errors:**
When a function calls another Result-returning function, propagate on failure using early return:
```typescript
if (!result.ok) {
  return result; // propagate unchanged
}
// use result.data safely here
```

**When to throw:**
Only for truly unexpected runtime failures — e.g., startup configuration validation in `index.ts`:
```typescript
if (!/^[0-9a-fA-F]{64}$/.test(env.VAULT_MASTER_KEY)) {
  throw new Error('VAULT_MASTER_KEY must be exactly 64 hex characters...');
}
```

**HTTP response envelope:**
All HTTP responses use the unified envelope. Use helpers from `@shikigami/types`:
```typescript
import { errorResponse, successResponse } from '@shikigami/types';

return c.json(successResponse(result.data), 202);
return c.json(errorResponse('AUTH_FAILED', 'Missing Authorization header'), 401);
```

Inline envelope objects are acceptable in auth middleware (vault/src/index.ts does this directly), but prefer helpers in route handlers.

## Logging

**Framework:** pino (structured JSON)

**Initialization pattern** (once per service, in `index.ts`):
```typescript
const logger = pino({
  level: env.LOG_LEVEL,
  name: 'vault', // or 'provisioner', etc.
});
```

**Usage:**
- `logger.info(...)` for startup, shutdown, key events
- `logger.info({ provider: provider.name }, 'Initialized cloud provider')` — structured fields first, message second
- `logger.error({ err: error }, 'Unhandled error')` — use `err` key for error objects
- Never use `console.log` in any production code — none detected in codebase

## Comments

**When to comment:**
- JSDoc on all exported functions and interfaces (public API surface)
- Inline comments explaining non-obvious logic or security reasoning
- Short inline comments for middleware behavior: `// Skip auth for health endpoint`

**JSDoc style:**
```typescript
/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns base64(iv + ciphertext + authTag).
 * Never throws -- returns Result<string>.
 */
export function encrypt(plaintext: string, key: Buffer): Result<string>
```

**Multi-line JSDoc with `@example`** used in shared packages like `@shikigami/config`:
```typescript
/**
 * @example
 * ```ts
 * const schema = createEnvSchema(z.object({ PORT: z.coerce.number() }));
 * const env = loadEnv(schema); // throws if missing
 * ```
 */
```

## Function Design

**Size:** Small and single-purpose. Provider methods are the longest (~30-50 lines). Route handlers stay thin — validate input, call provider/service, return response.

**Parameters:** Prefer named objects for complex data; primitive IDs passed directly:
- `createServer(spec: ServerSpec): Promise<Result<ProvisionJob>>`
- `encrypt(plaintext: string, key: Buffer): Result<string>`

**Return Values:** All async functions return `Promise<Result<T>>`. Synchronous functions return `Result<T>` or throw (for config validation).

**Async patterns:**
- `async/await` throughout — no raw Promise chains
- `Promise.all` for parallel operations: health checks run gateway and VPS probes in parallel
- `AbortController` with `setTimeout` for network timeouts

## Module Design

**Exports:**
- Named exports only, no default exports from library modules
- Exception: `index.ts` entry points in Hono services export `default { port, fetch }` for Bun compatibility
- Barrel pattern used only in shared packages (`shared/types/src/index.ts`)

**Dependency injection via Hono context:**
Services inject dependencies (db, masterKey, provider) into Hono `Variables` context and retrieve with `c.get('key')`:
```typescript
type Env = {
  Variables: {
    db: PostgresJsDatabase;
    masterKey: Buffer;
  };
};
const routes = new Hono<Env>();
```

**Environment configuration** (each tool has its own `env.ts`):
```typescript
// src/env.ts pattern
const envSchema = createEnvSchema(z.object({
  PORT: z.coerce.number().default(4002),
  DATABASE_URL: z.string(),
}));

export function loadVaultEnv(env?: Record<string, string | undefined>): Env {
  return loadEnv(envSchema, env);
}
```

---

*Convention analysis: 2026-02-20*
