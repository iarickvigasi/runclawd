# Testing Patterns

**Analysis Date:** 2026-02-20

## Test Framework

**Runner:**
- Vitest ^3.0.0
- Config: `/Users/iavi/Projects/Shikigami/vitest.config.ts` (root-level, workspace mode)
- Projects: `tools/*`, `services/*`, `shared/*`

**Assertion Library:**
- Vitest built-in (`expect` from `vitest`) — includes Chai-compatible matchers

**Run Commands:**
```bash
bun run test              # Run all tests across all workspace packages
```

No watch-mode or coverage commands are defined in root `package.json` scripts. Vitest CLI flags can be used directly if needed (`vitest --watch`, `vitest --coverage`).

## Test File Organization

**Location:**
- Tests live in `src/__tests__/` within each package — NOT co-located with source files

**Naming:**
- `*.test.ts` suffix: `result.test.ts`, `crypto.test.ts`, `credentials.test.ts`, `providers.test.ts`

**Structure:**
```
tools/vault/src/
  __tests__/
    credentials.test.ts   # Route handler integration tests (mocked DB)
    crypto.test.ts        # Unit tests for aes-gcm module
  crypto/
    aes-gcm.ts
  routes/
    credentials.ts

shared/types/src/
  __tests__/
    result.test.ts        # Unit tests for Result helpers
  result.ts

tools/provisioner/src/
  __tests__/
    providers.test.ts     # Unit tests for both cloud providers (mocked fetch)
  providers/
    hetzner.ts
    digitalocean.ts

tools/agent-client/src/
  __tests__/
    client.test.ts        # Unit tests for OpenClawClient (mocked fetch)
    health.test.ts        # Unit tests for health check functions (mocked fetch)
  openclaw/
    client.ts
    health.ts
```

## Test Structure

**Suite Organization:**
```typescript
import { describe, expect, it } from 'vitest';

describe('Module or class name', () => {
  describe('methodName()', () => {
    it('returns successful Result with data', () => { ... });
    it('returns err Result on HTTP error', async () => { ... });
    it('returns err Result on network error', async () => { ... });
  });
});
```

**Setup/Teardown:**
```typescript
import { afterEach, beforeEach, describe, it, vi } from 'vitest';

describe('OpenClawClient', () => {
  let client: OpenClawClient;

  beforeEach(() => {
    client = new OpenClawClient('v2026.2.14', 5000);
    vi.stubGlobal('fetch', vi.fn());       // Mock fetch before each test
  });

  afterEach(() => {
    vi.restoreAllMocks();                  // Always restore after each test
  });
});
```

**Patterns:**
- `beforeEach` instantiates the unit under test and stubs globals
- `afterEach` always calls `vi.restoreAllMocks()` — no exceptions
- Module-level `vi.stubGlobal('fetch', vi.fn())` used in `providers.test.ts` for the whole file; `beforeEach` re-stubs in other files
- Test fixtures (mock data objects) declared as `const` at module scope, outside `describe` blocks

## Mocking

**Framework:** Vitest (`vi` from `vitest`)

**Mocking global fetch:**
All HTTP clients use native `fetch`. Tests stub it at the global level:
```typescript
import { vi } from 'vitest';

// Per-suite setup (preferred)
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
  vi.restoreAllMocks();
});

// Per-suite at module level (alternative, used in providers.test.ts)
vi.stubGlobal('fetch', vi.fn());
```

**Mocking fetch responses:**
```typescript
// Success response
vi.mocked(fetch).mockResolvedValue(
  new Response(JSON.stringify({ server: { id: 42 } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }),
);

// Error response
vi.mocked(fetch).mockResolvedValue(
  new Response(JSON.stringify({ error: { message: 'limit exceeded' } }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  }),
);

// Network failure
vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));

// Abort/timeout
vi.mocked(fetch).mockRejectedValue(
  new DOMException('The operation was aborted', 'AbortError'),
);

// 204 No Content
vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }));
```

**Verifying call arguments:**
```typescript
// Verify URL and method
const [url, options] = vi.mocked(fetch).mock.calls[0];
expect(url).toBe('https://api.hetzner.cloud/v1/servers');
expect(options?.method).toBe('POST');

// Verify request body
const body = JSON.parse(options?.body as string);
expect(body.model).toBe('openclaw');

// Verify headers using objectContaining
expect(fetch).toHaveBeenCalledWith(
  'http://10.0.0.1:18789/v1/chat/completions',
  expect.objectContaining({
    headers: expect.objectContaining({
      Authorization: 'Bearer test-token-123',
    }),
  }),
);
```

**Mocking database (Drizzle ORM):**
No real database is used in tests. The mock DB pattern simulates Drizzle's query builder chain using `vi.fn()` with in-memory row storage. Defined as a factory function returning a mock object:
```typescript
function createSimpleMockDb(rows: Array<Record<string, unknown>> = []) {
  let storedRows = [...rows];

  return {
    insert: vi.fn().mockImplementation(() => ({
      values: vi.fn().mockImplementation((val) => ({
        onConflictDoUpdate: vi.fn().mockImplementation(() => {
          // simulate upsert logic
          return Promise.resolve();
        }),
      })),
    })),
    select: vi.fn().mockImplementation((cols?) => ({
      from: vi.fn().mockImplementation(() => ({
        where: vi.fn().mockImplementation(() =>
          Object.assign(Promise.resolve(resolveData()), {
            limit: vi.fn().mockImplementation(() => Promise.resolve(resolveData())),
          })
        ),
      })),
    })),
    delete: vi.fn().mockImplementation(() => ({
      where: vi.fn().mockImplementation(() => {
        storedRows = [];
        return Promise.resolve();
      }),
    })),
  };
}
```

**Mocking Hono context (route integration tests):**
Rather than mocking route dependencies individually, route tests create a real Hono app and inject mocks via middleware:
```typescript
function createTestApp(mockDb: Record<string, unknown>) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('db' as never, mockDb as never);
    c.set('masterKey' as never, masterKey as never);
    return next();
  });
  app.route('/credentials', credentialRoutes);
  return app;
}
```

**What to mock:**
- External HTTP calls (`fetch`) — always mock, never call real APIs or VPS IPs
- Database (Drizzle) — mock the query builder chain; never require a running PostgreSQL
- Global APIs (`vi.stubGlobal`) for `fetch`, `crypto.randomUUID` etc.

**What NOT to mock:**
- `node:crypto` functions — `randomBytes`, `createCipheriv`, `createDecipheriv` are used real in crypto tests
- The Result helpers (`ok`, `err`) — tested directly, not mocked
- The actual Hono app framework — route tests use real Hono with `app.request()`

## Fixtures and Factories

**Test Data:**
Module-scope constants for shared config fixtures:
```typescript
const mockConfig: GatewayConfig = {
  gatewayUrl: 'http://10.0.0.1:18789',
  authToken: 'test-token-123',
};

const mockSpec: ServerSpec = {
  name: 'test-server',
  region: 'fsn1',
  sshKeyIds: ['123'],
  labels: { managed_by: 'shikigami', user_id: 'u1' },
  userData: '#!/bin/bash\necho hello',
};
```

Response mock factories as module-scope functions (not inline):
```typescript
function mockFetchResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetchError(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
```

**Location:**
- Fixtures and factory functions live at the top of each test file — no shared fixture files
- The mock DB factory (`createSimpleMockDb`) lives in the test file that uses it (`credentials.test.ts`)

## Coverage

**Requirements:** None enforced — no coverage thresholds configured in `vitest.config.ts`

**View Coverage:**
```bash
# Not configured — run manually with vitest CLI if needed
# vitest --coverage
```

## Test Types

**Unit Tests:**
- Pure function testing with no external dependencies: `result.test.ts`, `crypto.test.ts`
- Class method testing with mocked dependencies: `client.test.ts`, `providers.test.ts`, `health.test.ts`
- Scope: one module per test file

**Integration Tests (light):**
- Route handler tests using real Hono with mocked infrastructure (DB, crypto keys): `credentials.test.ts`
- Tests verify end-to-end behavior through the HTTP layer using `app.request()`
- No real HTTP server started — Hono's `app.request()` used in-process

**E2E Tests:**
- Not present — no E2E framework configured

## Common Patterns

**Testing Result<T> returns — always check both branches:**
```typescript
it('returns successful ChatCompletionResponse', async () => {
  vi.mocked(fetch).mockResolvedValue(
    new Response(JSON.stringify(mockResponse), { status: 200 }),
  );

  const result = await client.sendMessage(mockConfig, [{ role: 'user', content: 'Hi' }]);

  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.data.id).toBe('chatcmpl-123');  // TypeScript-safe data access
  }
});

it('returns err Result on HTTP error', async () => {
  vi.mocked(fetch).mockResolvedValue(
    new Response('Internal Server Error', { status: 500, statusText: 'Internal Server Error' }),
  );

  const result = await client.sendMessage(mockConfig, [{ role: 'user', content: 'Hi' }]);

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe('GATEWAY_ERROR');
    expect(result.error.message).toContain('500');
  }
});
```

**Testing error codes explicitly:**
Always assert both `result.ok` AND `result.error.code` for error cases. Error codes are part of the contract.

**Using `expect.unreachable()` for impossible branches:**
```typescript
if (result.ok) {
  const value: string = result.data;
  expect(value).toBe('hello');
} else {
  expect.unreachable('Expected ok result');
}
```

**Testing HTTP routes:**
```typescript
const res = await app.request('/credentials/user-1/api_key', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ value: 'sk-my-secret-key' }),
});

expect(res.status).toBe(200);
const body = await res.json();
expect(body.ok).toBe(true);
```

**Testing that values are NOT present (security assertions):**
```typescript
for (const item of body.data) {
  expect(item).toHaveProperty('name');
  expect(item).not.toHaveProperty('value');
  expect(item).not.toHaveProperty('encryptedValue');
}
```

**Testing round-trips (e.g., encrypt/decrypt):**
```typescript
it('decrypt(encrypt(plaintext)) returns original plaintext', () => {
  const plaintext = 'sk-ant-1234567890abcdef';
  const encrypted = encrypt(plaintext, key);
  expect(encrypted.ok).toBe(true);
  if (encrypted.ok) {
    const decrypted = decrypt(encrypted.data, key);
    expect(decrypted.ok).toBe(true);
    if (decrypted.ok) {
      expect(decrypted.data).toBe(plaintext);
    }
  }
});
```

---

*Testing analysis: 2026-02-20*
