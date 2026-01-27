# Testing Guide

This document outlines the testing conventions and setup for the ClawdBot project.

## Test Framework

We use [Vitest](https://vitest.dev/) as our test framework for its:
- Native ESM support
- Fast execution with intelligent caching
- Built-in TypeScript support
- Compatible with our Turborepo setup

## Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with coverage
pnpm test -- --coverage

# Run tests for a specific package
pnpm --filter @clawdbot/api test
pnpm --filter @clawdbot/config test
```

## Test Structure

```
apps/api/
├── src/
│   ├── routes/
│   │   └── instances.ts
│   └── services/
│       └── hetzner.service.ts
└── tests/
    ├── setup.ts              # Global test setup (mocks, env vars)
    ├── helpers/
    │   ├── fixtures.ts       # Test data factories
    │   └── app.ts            # Test app builder
    ├── routes/
    │   └── instances.test.ts # Route tests
    └── services/
        └── hetzner.service.test.ts

packages/config/
└── tests/
    └── plans.test.ts         # Configuration tests
```

## Writing Tests

### Test File Naming

- Unit tests: `*.test.ts`
- Integration tests: `*.integration.test.ts`
- E2E tests: `*.e2e.test.ts`

### Test Organization

Use `describe` blocks to group related tests:

```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('FeatureName', () => {
  describe('methodName', () => {
    it('describes the expected behavior', () => {
      // Arrange
      // Act
      // Assert
    });
  });
});
```

### Using Fixtures

Use factory functions for consistent test data:

```typescript
import { createMockInstance, createMockUser } from '../helpers/fixtures';

const user = createMockUser({ email: 'custom@example.com' });
const instance = createMockInstance({ status: 'running' });
```

### Mocking

#### Mocking Modules

```typescript
vi.mock('ioredis', () => ({
  default: vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
  })),
}));
```

#### Mocking Fastify Services

```typescript
const mockHetznerService = {
  createServer: vi.fn().mockResolvedValue({ id: 123 }),
  deleteServer: vi.fn().mockResolvedValue(undefined),
};

app.decorate('services', { hetzner: mockHetznerService });
```

#### Mocking Global Fetch

```typescript
const mockFetch = vi.fn();
global.fetch = mockFetch;

mockFetch.mockResolvedValueOnce({
  ok: true,
  json: () => Promise.resolve({ data: 'response' }),
});
```

## API Route Testing

Use Fastify's `inject()` for HTTP testing:

```typescript
import Fastify from 'fastify';
import { instanceRoutes } from '../../src/routes/instances';

describe('Instance Routes', () => {
  let app;

  beforeEach(async () => {
    app = Fastify({ logger: false });
    // Setup mocks...
    await app.register(instanceRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns 200 for valid request', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/',
    });

    expect(response.statusCode).toBe(200);
  });
});
```

## Coverage Targets

| Package | Target | Rationale |
|---------|--------|-----------|
| `apps/api/routes` | 80% | Critical business logic |
| `apps/api/services` | 70% | External integrations |
| `apps/api/jobs` | 60% | Background processing |
| `packages/db` | 50% | Schema definitions |
| `packages/config` | 90% | Configuration validation |

## Environment Variables

Test environment variables are configured in `tests/setup.ts`:

```typescript
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgres://test:test@localhost:5432/test';
// ... other test env vars
```

## Continuous Integration

Tests run automatically in GitHub Actions:

1. All tests run on every push and pull request
2. Coverage reports are uploaded to Codecov
3. Test failures block merging to main

## Best Practices

1. **Isolation**: Each test should be independent
2. **Fast**: Keep tests fast by mocking external services
3. **Readable**: Use descriptive test names
4. **Deterministic**: Avoid time-dependent or random tests
5. **Clean up**: Use `afterEach` to reset mocks and state

## Debugging Tests

```bash
# Run with verbose output
pnpm test -- --reporter=verbose

# Run a single test file
pnpm test apps/api/tests/routes/instances.test.ts

# Run tests matching a pattern
pnpm test -- --testNamePattern="creates instance"
```
