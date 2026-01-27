import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

// Mock Clerk
vi.mock('@clerk/fastify', () => ({
  clerkPlugin: vi.fn().mockImplementation(async () => {}),
  getAuth: vi.fn(),
}));

// Mock drizzle-orm
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

import { authPlugin } from '../../src/plugins/auth.js';
import { getAuth } from '@clerk/fastify';

describe('Auth Plugin', () => {
  let app: FastifyInstance;

  function setupApp() {
    app = Fastify({ logger: false });

    // Register a named 'database' plugin to satisfy authPlugin dependency
    app.register(
      fp(
        async (fastify) => {
          fastify.decorate('db', {
            select: vi.fn().mockReturnThis(),
            from: vi.fn().mockReturnThis(),
            where: vi.fn().mockReturnThis(),
            limit: vi.fn().mockResolvedValue([]),
            insert: vi.fn().mockReturnThis(),
            values: vi.fn().mockReturnThis(),
            returning: vi.fn().mockResolvedValue([]),
          });
        },
        { name: 'database' }
      )
    );
  }

  beforeEach(() => {
    setupApp();
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  it('decorates app with authenticate function', async () => {
    await app.register(authPlugin);
    await app.ready();

    expect(app.authenticate).toBeDefined();
    expect(typeof app.authenticate).toBe('function');
  });

  it('throws UnauthorizedError when no userId', async () => {
    (getAuth as any).mockReturnValue({ userId: null });

    await app.register(authPlugin);
    await app.ready();

    const request = { user: undefined } as any;

    await expect(app.authenticate(request)).rejects.toThrow('Authentication required');
  });

  it('looks up user by clerkId', async () => {
    const mockUser = { id: 'user_1', clerkId: 'clerk_123', email: 'test@test.com' };
    (getAuth as any).mockReturnValue({ userId: 'clerk_123' });

    await app.register(authPlugin);
    await app.ready();

    const mockDb = app.db as any;
    mockDb.limit.mockResolvedValueOnce([mockUser]);

    const request = { user: undefined } as any;
    await app.authenticate(request);

    expect(request.user).toEqual(mockUser);
  });

  it('creates new user on first login', async () => {
    const newUser = { id: 'user_new', clerkId: 'clerk_456', email: 'new@test.com' };
    (getAuth as any).mockReturnValue({
      userId: 'clerk_456',
      sessionClaims: { email: 'new@test.com' },
    });

    await app.register(authPlugin);
    await app.ready();

    const mockDb = app.db as any;
    // First select returns empty (user not found)
    mockDb.limit.mockResolvedValueOnce([]);
    // Insert returns new user
    mockDb.returning.mockResolvedValueOnce([newUser]);

    const request = { user: undefined } as any;
    await app.authenticate(request);

    expect(request.user).toEqual(newUser);
    expect(mockDb.insert).toHaveBeenCalled();
  });

  it('sets request.user for existing user', async () => {
    const existingUser = { id: 'user_1', clerkId: 'clerk_123', email: 'existing@test.com' };
    (getAuth as any).mockReturnValue({ userId: 'clerk_123' });

    await app.register(authPlugin);
    await app.ready();

    const mockDb = app.db as any;
    mockDb.limit.mockResolvedValueOnce([existingUser]);

    const request = { user: undefined } as any;
    await app.authenticate(request);

    expect(request.user).toBe(existingUser);
  });
});
