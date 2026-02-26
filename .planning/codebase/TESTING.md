# Testing Patterns

**Analysis Date:** 2026-02-26

## Test Framework

**Runner:**
- Vitest 2.1.0
- Config: `vitest.config.ts` at root with workspace overrides in `apps/*/vitest.config.ts` and `packages/*/vitest.config.ts`
- Environment: `node` for backend APIs, `jsdom` for React frontend

**Assertion Library:**
- Built-in Vitest assertions (compatible with Jest)
- Core: `expect()` for all assertions
- No additional assertion library required

**Run Commands:**
```bash
pnpm test                # Run all tests across monorepo
pnpm test --ui           # Run with UI dashboard
pnpm test --coverage     # Generate coverage report
pnpm --filter @clawdbot/api test          # Backend tests only
pnpm --filter @clawdbot/web test          # Frontend tests only
pnpm --filter @clawdbot/config test       # Shared config tests only
```

## Test File Organization

**Location:**
- Backend: `apps/api/tests/` - mirrors `src/` structure
- Frontend: `apps/web/tests/` - mirrors `src/` structure
- Shared packages: `packages/{name}/tests/` - mirrors `src/` structure
- Tests live alongside source code structure but in separate `tests/` directory

**Naming:**
- `{name}.test.ts` for unit/integration tests
- `{name}.spec.ts` alternative (not used in this codebase)
- Test file name mirrors source file being tested: `src/lib/errors.ts` → `tests/lib/errors.test.ts`

**Structure:**
```
apps/api/
├── src/
│   ├── lib/
│   │   └── errors.ts
│   ├── routes/
│   │   └── instances.ts
│   ├── services/
│   │   └── hetzner.service.ts
│   └── jobs/
│       └── provision.job.ts
├── tests/
│   ├── setup.ts              # Global test setup
│   ├── helpers/
│   │   └── fixtures.ts       # Factory functions for test data
│   ├── lib/
│   │   └── errors.test.ts
│   ├── routes/
│   │   └── instances.test.ts
│   ├── services/
│   │   └── hetzner.service.test.ts
│   └── jobs/
│       └── provision.job.test.ts
```

## Test Structure

**Suite Organization:**
```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('ComponentOrFunction', () => {
  // Setup/teardown
  beforeEach(() => {
    // Reset mocks, create fixtures
  });

  afterEach(() => {
    // Cleanup, close connections
  });

  // Grouped test cases
  describe('method or behavior', () => {
    it('should do something specific', () => {
      // Arrange
      const input = createMockData();

      // Act
      const result = functionUnderTest(input);

      // Assert
      expect(result).toBe(expected);
    });

    it('handles edge case', () => {
      // Arrange, Act, Assert
    });
  });
});
```

**Patterns:**
- Use `describe()` blocks to group related tests (one per function/component)
- Use nested `describe()` for method-level grouping
- One `it()` test per behavior/assertion (avoid testing multiple things in one test)
- Arrange-Act-Assert (AAA) pattern within test body
- Test names start with "should" or describe the condition: `it('should throw NotFoundError')`
- Setup shared mocks in `beforeEach()`, reset in `afterEach()`
- Use `vi.clearAllMocks()` in `afterEach()` to prevent test pollution

## Mocking

**Framework:** Vitest's built-in `vi` mock utilities

**Patterns:**
```typescript
// Mock an entire module
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
    and: vi.fn((...conditions) => ({ conditions, type: 'and' })),
  };
});

// Mock a specific function
vi.mock('../../src/jobs/index.js', () => ({
  getProvisionQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
}));

// Create mock object for database
const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  returning: vi.fn().mockResolvedValue([createMockInstance()]),
};

// Mock Fastify app instance
let app: FastifyInstance;
beforeEach(async () => {
  app = Fastify({ logger: false });
  app.decorate('db', mockDb);
  app.decorate('services', { hetzner: {...}, terminal: {...} });
  app.decorate('authenticate', async (request: { user: User }) => {
    request.user = mockUser;
  });
  await app.register(instanceRoutes);
});
```

**What to Mock:**
- External API clients (Hetzner, Stripe, Clerk, Resend)
- Database connections and queries (Drizzle ORM)
- File system operations
- Network calls (fetch, HTTP requests)
- Environment-dependent modules (crypto, date functions if needed)
- Fastify plugins and decorators in route tests
- Third-party libraries with side effects (ssh2, ioredis, bullmq)

**What NOT to Mock:**
- Core business logic being tested
- Error classes and utilities (test real implementations)
- Type definitions and interfaces
- Pure utility functions (string helpers, formatters)
- Response formatting/parsing

## Fixtures and Factories

**Test Data:**
Located in `apps/api/tests/helpers/fixtures.ts`:

```typescript
import type { Instance, User, Subscription } from '@clawdbot/types';

export function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user_test123',
    clerkId: 'clerk_test123',
    email: 'test@example.com',
    stripeCustomerId: 'cus_test123',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function createMockInstance(overrides: Partial<Instance> = {}): Instance {
  return {
    id: 'inst_test123',
    userId: 'user_test123',
    plan: 'starter',
    status: 'running',
    // ...other defaults...
    ...overrides,
  };
}

export const mockHetznerServer = {
  id: 123456,
  name: 'clawdbot-user_test123',
  status: 'running',
  public_net: { ipv4: { ip: '1.2.3.4' } },
};
```

**Pattern:**
- Factory functions with `create{Entity}()` naming
- All factories accept `overrides: Partial<T>` parameter for test-specific values
- Sensible defaults for all required fields
- Keep fixtures minimal - only include fields needed for tests
- Shared across all tests in same package

**Location:**
- `apps/api/tests/helpers/fixtures.ts` - Backend fixtures
- `apps/web/tests/helpers/` - Frontend fixtures (if needed)

## Coverage

**Requirements:**
```
Statements: 95%
Branches: 90%
Functions: 95%
Lines: 95%
```

**View Coverage:**
```bash
pnpm test --coverage
# Generates HTML report in coverage/
# View at: coverage/index.html
```

**Configuration:**
- Provider: v8 (built-in to Vitest)
- Reporters: text, json, html, lcov
- Exclude patterns:
  - `**/node_modules/**`
  - `**/dist/**`
  - `**/.next/**`
  - `**/tests/**` (test files themselves)
  - `**/*.test.ts`, `**/*.spec.ts`
  - `**/vitest.config.ts`

## Test Types

**Unit Tests:**
- Scope: Single function/method in isolation
- Approach: Test inputs and outputs with mocked dependencies
- Example: `tests/lib/errors.test.ts` - tests error classes with various inputs
- Assert: Return values, method calls, error properties
- Location: `tests/lib/`, `tests/utils/`

**Integration Tests:**
- Scope: Multiple components working together (service + database, route + middleware)
- Approach: Mock external systems (Hetzner, Stripe), test real route/service logic
- Example: `tests/routes/instances.test.ts` - tests HTTP route with mocked db/auth
- Assert: HTTP response codes, database queries made, error handling
- Location: `tests/routes/`, `tests/jobs/`, `tests/services/`

**E2E Tests:**
- Status: **Not currently implemented**
- Would test complete user flows end-to-end with real database/services
- Could use framework like Playwright or Cypress in future

## Common Patterns

**Async Testing:**
```typescript
// Using async/await
it('should fetch instances', async () => {
  const token = 'test-token';
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: vi.fn().mockResolvedValue({ data: [mockInstance] }),
  });

  const result = await api.getInstances(token);

  expect(result.data).toEqual([mockInstance]);
  expect(global.fetch).toHaveBeenCalledWith(
    `${API_URL}/api/instances`,
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${token}` }) })
  );
});

// Using mockResolvedValue for promises
const mockFn = vi.fn().mockResolvedValue({ data: [] });
const result = await mockFn();
expect(result.data).toEqual([]);
```

**Error Testing:**
```typescript
describe('NotFoundError', () => {
  it('sets correct status code and error code', () => {
    const error = new NotFoundError('User');
    expect(error.message).toBe('User not found');
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
  });

  it('is an instance of AppError', () => {
    const error = new NotFoundError('Instance');
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
  });
});

// Expecting thrown errors
it('throws UnauthorizedError when token missing', async () => {
  await expect(api.getInstances('')).rejects.toThrow('Unauthorized');
  // or
  await expect(api.getInstances('')).rejects.toThrow(UnauthorizedError);
});
```

**Mock Behavior Control:**
```typescript
// Mock that behaves differently on multiple calls
const mockDb = {
  limit: vi.fn()
    .mockResolvedValueOnce([instance1])  // First call
    .mockResolvedValueOnce([instance2])  // Second call
    .mockRejectedValueOnce(new Error('DB Error')), // Third call
};

// Mock with side effects
const mockCreate = vi.fn(async (data) => {
  mockDb.records.push(data); // Side effect
  return { id: 'new-id', ...data };
});

// Verify mock was called with specific arguments
expect(mockDb.insert).toHaveBeenCalledWith(
  expect.objectContaining({ userId: 'user_test123' })
);
```

**Testing React Hooks:**
```typescript
// Frontend hook tests use similar patterns
describe('useInstances', () => {
  beforeEach(() => {
    // Mock Clerk auth
    const useAuth = vi.mocked(useAuth as any);
    useAuth.mockReturnValue({
      getToken: vi.fn().mockResolvedValue('mock-token'),
    });

    // Mock API
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ data: [mockInstance] }),
    });
  });

  it('should fetch instances on mount', async () => {
    const { result } = renderHook(() => useInstances());

    await waitFor(() => {
      expect(result.current.data).toEqual([mockInstance]);
    });
  });
});
```

## Setup and Teardown

**Global Setup (`apps/api/tests/setup.ts`):**
```typescript
import { vi, beforeAll, afterAll, afterEach } from 'vitest';

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgres://test:test@localhost:6432/test';

// Global mocks for dependencies
vi.mock('ioredis', () => ({
  default: vi.fn(() => ({ get: vi.fn(), set: vi.fn() })),
}));

vi.mock('bullmq', () => ({
  Queue: vi.fn(() => ({ add: vi.fn() })),
  Worker: vi.fn(() => ({ on: vi.fn() })),
}));

beforeAll(() => {
  // Setup before all tests
});

afterEach(() => {
  vi.clearAllMocks(); // Reset mocks between tests
});

afterAll(() => {
  // Cleanup after all tests
});
```

**Per-Test Setup:**
```typescript
describe('TestSuite', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    // Create fresh app instance for each test
    app = Fastify({ logger: false });
    // Setup mocks and decorators
    await app.register(instanceRoutes);
  });

  afterEach(async () => {
    // Close app and cleanup resources
    await app.close();
  });

  it('test case', async () => {
    const response = await app.inject({ method: 'GET', url: '/' });
    expect(response.statusCode).toBe(200);
  });
});
```

## Test Timeout

**Configuration:**
```typescript
export default defineConfig({
  test: {
    testTimeout: 10000,    // 10 seconds per test
    hookTimeout: 10000,    // 10 seconds for hooks
  },
});
```

**When to increase:**
- Database operations in integration tests
- External API calls (if not mocked properly)
- Complex async operations with multiple awaits
- Example: `it('slow test', async () => { ... }, 20000)` to override for single test

---

*Testing analysis: 2026-02-26*
