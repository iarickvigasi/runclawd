import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { webhookRoutes } from '../routes/webhooks.js';

// Mock @shikigami/auth/fastify
vi.mock('@shikigami/auth/fastify', () => ({
  verifyWebhook: vi.fn(),
}));

// Import mock after vi.mock declaration
const { verifyWebhook } = await import('@shikigami/auth/fastify');
const mockVerifyWebhook = vi.mocked(verifyWebhook);

/**
 * Create a mock Drizzle DB that tracks insert/update operations.
 */
function createMockDb() {
  const rows: Array<Record<string, unknown>> = [];
  let lastOperation: string | null = null;

  return {
    insert: vi.fn().mockImplementation(() => ({
      values: vi.fn().mockImplementation((val: Record<string, unknown>) => ({
        onConflictDoUpdate: vi.fn().mockImplementation(() => {
          const idx = rows.findIndex((r) => r.clerkId === val.clerkId);
          if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...val, updatedAt: new Date() };
          } else {
            rows.push({
              id: crypto.randomUUID(),
              ...val,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          }
          lastOperation = 'insert';
          return Promise.resolve();
        }),
      })),
    })),

    update: vi.fn().mockImplementation(() => ({
      set: vi.fn().mockImplementation(() => ({
        where: vi.fn().mockImplementation(() => {
          lastOperation = 'update';
          return Promise.resolve();
        }),
      })),
    })),

    getRows: () => rows,
    getLastOperation: () => lastOperation,
  };
}

function buildApp(mockDb: ReturnType<typeof createMockDb>) {
  const app = Fastify({ logger: false });
  app.register(webhookRoutes, { db: mockDb as never });
  return app;
}

describe('Webhook routes', () => {
  it('valid user.created event inserts user record', async () => {
    const mockDb = createMockDb();
    const app = buildApp(mockDb);

    mockVerifyWebhook.mockResolvedValueOnce({
      type: 'user.created',
      object: 'event',
      data: {
        id: 'clerk_user_123',
        email_addresses: [
          {
            email_address: 'test@example.com',
            id: 'ea_1',
            object: 'email_address',
          },
        ],
        first_name: 'John',
        last_name: 'Doe',
      },
    } as never);

    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    expect(mockDb.insert).toHaveBeenCalled();

    const rows = mockDb.getRows();
    expect(rows.length).toBe(1);
    expect(rows[0].clerkId).toBe('clerk_user_123');
    expect(rows[0].email).toBe('test@example.com');
    expect(rows[0].name).toBe('John Doe');
  });

  it('duplicate user.created event upserts (no error)', async () => {
    const mockDb = createMockDb();
    const app = buildApp(mockDb);

    const webhookEvent = {
      type: 'user.created',
      object: 'event',
      data: {
        id: 'clerk_user_456',
        email_addresses: [
          {
            email_address: 'dupe@example.com',
            id: 'ea_2',
            object: 'email_address',
          },
        ],
        first_name: 'Jane',
        last_name: null,
      },
    } as never;

    mockVerifyWebhook.mockResolvedValueOnce(webhookEvent);
    mockVerifyWebhook.mockResolvedValueOnce(webhookEvent);

    // First call
    const res1 = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      payload: {},
    });
    expect(res1.statusCode).toBe(200);

    // Second call (duplicate)
    const res2 = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      payload: {},
    });
    expect(res2.statusCode).toBe(200);

    // Upsert should have handled the duplicate
    const rows = mockDb.getRows();
    expect(rows.length).toBe(1);
    expect(rows[0].clerkId).toBe('clerk_user_456');
  });

  it('invalid webhook signature returns 400', async () => {
    const mockDb = createMockDb();
    const app = buildApp(mockDb);

    mockVerifyWebhook.mockRejectedValueOnce(new Error('Invalid signature'));

    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      payload: {},
    });

    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('WEBHOOK_INVALID');
  });

  it('unknown event type is acknowledged (200) but no DB operation', async () => {
    const mockDb = createMockDb();
    const app = buildApp(mockDb);

    mockVerifyWebhook.mockResolvedValueOnce({
      type: 'session.created',
      object: 'event',
      data: { id: 'sess_123' },
    } as never);

    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    expect(mockDb.insert).not.toHaveBeenCalled();
    expect(mockDb.update).not.toHaveBeenCalled();
  });
});
