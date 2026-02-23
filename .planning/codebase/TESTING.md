# Testing Patterns

**Analysis Date:** 2026-02-23

## Test Framework

**Runner:**
- Vitest 3.x
- Root config: `/Users/iavi/Projects/Shikigami/vitest.config.ts`
- Project-based: discovers tests across all workspace packages via `projects: ['tools/*', 'services/*', 'shared/*']`
- No per-package vitest config — single root config drives all packages

**Assertion Library:**
- Vitest built-in (`expect`) — no separate assertion library

**Type checking in tests:**
- `expectTypeOf` (Vitest built-in) used for type-level assertions in shared package tests

**Run Commands:**
```bash
bun run test              # Run all tests across all workspaces
bun run test              # (also works per-package from within each package dir)
```

Note: Use `bun run test` not `bun test` to avoid Bun's built-in test runner.

## Test File Organization

**Location:**
- Tests are co-located within each package under `src/__tests__/`
- Never placed outside the `src/` tree

**Naming:**
- All test files use `*.test.ts` suffix
- Named after the module or route they test: `credentials.test.ts`, `providers.test.ts`, `client.test.ts`

**Structure:**
```
tools/vault/src/__tests__/
  credentials.test.ts    # Route handler tests (Hono app)
  crypto.test.ts         # Pure function unit tests

tools/agent-client/src/__tests__/
  client.test.ts         # OpenClawClient class tests
  health.test.ts         # Health check function tests

tools/provisioner/src/__tests__/
  providers.test.ts      # HetznerProvider + DigitalOceanProvider tests

services/api/src/__tests__/
  users.test.ts          # Fastify user route tests
  webhooks.test.ts       # Fastify webhook route tests

shared/types/src/__tests__/
  result.test.ts         # Result<T> type tests

shared/config/src/__tests__/
  env.test.ts            # loadEnv() / createEnvSchema() tests

shared/auth/src/__tests__/
  types.test.ts          # AuthUser / AuthSession type tests
```

## Test Structure

**Suite Organization:**
```typescript
import { describe, expect, it, vi } from 'vitest';

describe('FeatureName', () => {
  describe('methodOrScenario()', () => {
    it('describes specific behavior in plain English', async () => {
      // arrange
      // act
      // assert
    });
  });
});
```

**Patterns:**
- Top-level `describe` names the class, module, or route group being tested
- Nested `describe` groups by method name or scenario (e.g., `describe('createServer', ...)`)
- `it()` descriptions are full sentences that state the expected behavior
- Setup via `beforeEach` for stateful objects (provider instances, mocked fetch)
- Teardown via `afterEach(() => vi.restoreAllMocks())` — always restore after fetch stubbing

**Fastify route test pattern (services/api):**
```typescript
function buildApp(mockDb: ReturnType<typeof createMockDb>) {
  const app = Fastify({ logger: false });
  app.register(userRoutes, { db: mockDb as never });
  return app;
}

it('authenticated request returns local user', async () => {
  const mockDb = createMockDb([existingUser]);
  const app = buildApp(mockDb);

  mockGetAuth.mockReturnValueOnce({ userId: 'clerk_user_abc', ... } as never);

  const res = await app.inject({ method: 'GET', url: '/api/users/me' });

  expect(res.statusCode).toBe(200);
  const body = res.json();
  expect(body.ok).toBe(true);
  expect(body.data.clerkId).toBe('clerk_user_abc');
});
```

**Hono route test pattern (tools/vault, tools/provisioner):**
```typescript
function createTestApp(mockDb: Record<string, unknown>) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('db' as never, mockDb as never);
    return next();
  });
  app.route('/credentials', credentialRoutes);
  return app;
}

const res = await app.request('/credentials/user-1/api_key', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ value: 'sk-my-secret-key' }),
});
expect(res.status).toBe(200);
```

## Mocking

**Framework:** Vitest (`vi`)

**Mocking fetch (tools with external HTTP calls):**
```typescript
// Top-level stub — applies for all tests in file
vi.stubGlobal('fetch', vi.fn());

beforeEach(() => {
  vi.mocked(fetch).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// Per-test response
vi.mocked(fetch).mockResolvedValue(
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }),
);
```

**Mocking modules (services/api):**
```typescript
// Declare mock before any imports
vi.mock('@shikigami/auth/fastify', () => ({
  getAuth: vi.fn(),
  clerkPlugin: vi.fn(),
}));

// Import the mock AFTER vi.mock declaration
const { getAuth } = await import('@shikigami/auth/fastify');
const mockGetAuth = vi.mocked(getAuth);

// Per-test behavior
mockGetAuth.mockReturnValueOnce({ userId: 'clerk_user_abc', ... } as never);
```

**Mocking Drizzle DB (all route tests):**
Tests never connect to a real database. Instead, factory functions create in-memory mock DB objects that simulate Drizzle's query builder chain:

```typescript
function createMockDb(initialRows: Array<Record<string, unknown>> = []) {
  const rows = [...initialRows];

  return {
    select: vi.fn().mockImplementation(() => ({
      from: vi.fn().mockImplementation(() => ({
        where: vi.fn().mockImplementation(() =>
          Object.assign(Promise.resolve([...rows]), {
            limit: vi.fn().mockImplementation(() => Promise.resolve([...rows])),
          }),
        ),
      })),
    })),
    insert: vi.fn().mockImplementation(() => ({
      values: vi.fn().mockImplementation((val) => ({
        onConflictDoUpdate: vi.fn().mockImplementation(() => ({
          returning: vi.fn().mockImplementation(() => {
            // mutate rows, return new row
            return Promise.resolve([newUser]);
          }),
        })),
      })),
    })),
    getRows: () => rows,  // test inspection helper
  };
}
```

**What to Mock:**
- `global.fetch` — all external HTTP calls (cloud provider APIs, OpenClaw Gateway)
- Database — Drizzle ORM query builder via factory function pattern
- Clerk auth module — `@shikigami/auth/fastify` in API route tests

**What NOT to Mock:**
- `node:crypto` built-ins — test real encryption/decryption behavior
- `@shikigami/types` helpers (`ok`, `err`, `successResponse`, `errorResponse`) — use real implementations
- Zod validation — test real schema parsing in `shared/config` tests

## Helper Factories

**Test response factory (provisioner):**
```typescript
function mockFetchResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetch204(): Response {
  return new Response(null, { status: 204 });
}

function mockFetchError(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
```

**Location of test data:**
- Inline in test files — no separate fixtures directory
- Shared mock config objects defined at file scope: `const mockConfig: GatewayConfig = { ... };`
- Per-test DB state passed as constructor argument to `createMockDb(initialRows)`

## Coverage

**Requirements:** None explicitly enforced (no coverage thresholds in config)

**View Coverage:**
```bash
bun run test --coverage
```

## Test Types

**Unit Tests:**
- Pure functions: crypto operations (`tools/vault/src/__tests__/crypto.test.ts`), Result helpers (`shared/types/src/__tests__/result.test.ts`), env loading (`shared/config/src/__tests__/env.test.ts`)
- Class methods with mocked fetch: `OpenClawClient` (`tools/agent-client/src/__tests__/client.test.ts`), provider implementations (`tools/provisioner/src/__tests__/providers.test.ts`)

**Integration Tests:**
- Route handlers tested with real HTTP framework but mocked dependencies
- Fastify routes: use `app.inject()` for in-process HTTP (`services/api/src/__tests__/`)
- Hono routes: use `app.request()` for in-process HTTP (`tools/vault/src/__tests__/`, `tools/agent-client`)
- Real framework middleware stack runs; only external I/O is mocked

**E2E Tests:**
- Not present in codebase

**Type Tests:**
- `expectTypeOf` used to assert TypeScript type shapes at compile time (`shared/auth/src/__tests__/types.test.ts`)

## Common Patterns

**Asserting Result<T> values:**
Always check `.ok` before accessing `.data` or `.error` — mirrors production usage:
```typescript
const result = await client.sendMessage(mockConfig, messages);

expect(result.ok).toBe(true);
if (result.ok) {
  expect(result.data.id).toBe('chatcmpl-123');
}

// Error path
expect(result.ok).toBe(false);
if (!result.ok) {
  expect(result.error.code).toBe('GATEWAY_ERROR');
  expect(result.error.message).toContain('500');
}
```

**Asserting API response envelopes:**
HTTP responses always follow `{ ok, data?, error? }` — test the envelope shape:
```typescript
const body = res.json();
expect(body.ok).toBe(true);
expect(body.data.clerkId).toBe('clerk_user_abc');

// Error envelope
expect(body.ok).toBe(false);
expect(body.error.code).toBe('AUTH_UNAUTHENTICATED');
```

**Asserting mock DB was called:**
```typescript
expect(mockDb.insert).toHaveBeenCalled();
expect(mockDb.insert).not.toHaveBeenCalled();

// Inspect stored state via test helper
const rows = mockDb.getRows();
expect(rows.length).toBe(1);
expect(rows[0].clerkId).toBe('clerk_user_123');
```

**Network error testing:**
```typescript
vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));
// or for timeout/abort:
vi.mocked(fetch).mockRejectedValue(new DOMException('The operation was aborted', 'AbortError'));
```

**Async Testing:**
All async tests use `async/await` consistently. No `done` callbacks or raw Promise `.then()`.

**expect.unreachable():**
Used in discriminated union tests to assert a branch should never be reached:
```typescript
if (result.ok) {
  const value: string = result.data;
  expect(value).toBe('hello');
} else {
  expect.unreachable('Expected ok result');
}
```

---

*Testing analysis: 2026-02-23*
