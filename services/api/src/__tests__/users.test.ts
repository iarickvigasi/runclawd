import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { userRoutes } from '../routes/users.js';

// Mock @shikigami/auth/fastify
vi.mock('@shikigami/auth/fastify', () => ({
  getAuth: vi.fn(),
  clerkPlugin: vi.fn(),
}));

const { getAuth } = await import('@shikigami/auth/fastify');
const mockGetAuth = vi.mocked(getAuth);

/**
 * Create a mock Drizzle DB for user route testing.
 */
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
      values: vi.fn().mockImplementation((val: Record<string, unknown>) => ({
        onConflictDoUpdate: vi.fn().mockImplementation(() => ({
          returning: vi.fn().mockImplementation(() => {
            const newUser = {
              id: crypto.randomUUID(),
              ...val,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            rows.push(newUser);
            return Promise.resolve([newUser]);
          }),
        })),
      })),
    })),

    getRows: () => rows,
  };
}

function buildApp(mockDb: ReturnType<typeof createMockDb>) {
  const app = Fastify({ logger: false });
  app.register(userRoutes, { db: mockDb as never });
  return app;
}

describe('User routes', () => {
  it('authenticated request returns local user', async () => {
    const existingUser = {
      id: 'uuid-123',
      clerkId: 'clerk_user_abc',
      email: 'user@example.com',
      name: 'Test User',
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-01-01'),
    };

    const mockDb = createMockDb([existingUser]);
    const app = buildApp(mockDb);

    mockGetAuth.mockReturnValueOnce({
      userId: 'clerk_user_abc',
      sessionId: 'sess_123',
      sessionClaims: {},
      getToken: vi.fn(),
      has: vi.fn(),
      debug: vi.fn(),
    } as never);

    const res = await app.inject({
      method: 'GET',
      url: '/api/users/me',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.data.clerkId).toBe('clerk_user_abc');
    expect(body.data.email).toBe('user@example.com');
  });

  it('unauthenticated request returns 401', async () => {
    const mockDb = createMockDb();
    const app = buildApp(mockDb);

    mockGetAuth.mockReturnValueOnce({
      userId: null,
      sessionId: null,
      sessionClaims: null,
      getToken: vi.fn(),
      has: vi.fn(),
      debug: vi.fn(),
    } as never);

    const res = await app.inject({
      method: 'GET',
      url: '/api/users/me',
    });

    expect(res.statusCode).toBe(401);
    const body = res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('AUTH_UNAUTHENTICATED');
  });

  it('authenticated but no local user triggers on-demand creation', async () => {
    const mockDb = createMockDb([]); // Empty -- no existing user
    const app = buildApp(mockDb);

    mockGetAuth.mockReturnValueOnce({
      userId: 'clerk_new_user',
      sessionId: 'sess_456',
      sessionClaims: {},
      getToken: vi.fn(),
      has: vi.fn(),
      debug: vi.fn(),
    } as never);

    const res = await app.inject({
      method: 'GET',
      url: '/api/users/me',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.data.clerkId).toBe('clerk_new_user');
    expect(body.data.email).toBe('pending@webhook');
    expect(body.data.name).toBeNull();

    // Verify insert was called (on-demand creation)
    expect(mockDb.insert).toHaveBeenCalled();
  });
});
