import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

import { instanceRoutes } from '../../src/routes/instances.js';
import { createMockInstance } from '../helpers/fixtures.js';

// Mock modules
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
    and: vi.fn((...conditions) => ({ conditions, type: 'and' })),
  };
});

vi.mock('../../src/jobs/index.js', () => ({
  getProvisionQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
  getMonitorQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
}));

describe('Instance Routes', () => {
  let app: FastifyInstance;
  const mockUser = { id: 'user_test123', email: 'test@example.com' };

  beforeEach(async () => {
    app = Fastify({ logger: false });

    // Mock database
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([createMockInstance()]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    app.decorate('db', mockDb);

    // Mock services
    app.decorate('services', {
      hetzner: {
        powerOnServer: vi.fn().mockResolvedValue({}),
        powerOffServer: vi.fn().mockResolvedValue({}),
        rebootServer: vi.fn().mockResolvedValue({}),
        getServerMetrics: vi.fn().mockResolvedValue({}),
      },
    });

    // Mock authenticate hook
    app.decorate('authenticate', async (request: { user: typeof mockUser }) => {
      request.user = mockUser;
    });

    await app.register(instanceRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /', () => {
    it('returns user instances', async () => {
      const mockInstances = [createMockInstance(), createMockInstance({ id: 'inst_test456' })];
      const mockDb = app.db as unknown as {
        orderBy: ReturnType<typeof vi.fn>;
      };
      mockDb.orderBy.mockResolvedValueOnce(mockInstances);

      const response = await app.inject({
        method: 'GET',
        url: '/',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });
  });

  describe('GET /:id', () => {
    it('returns instance by ID when owned by user', async () => {
      const mockInstance = createMockInstance();
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data).toBeDefined();
    });

    it('returns 404 when instance not found', async () => {
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/nonexistent',
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('POST /', () => {
    it('creates instance with valid plan', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/',
        payload: { plan: 'starter' },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data).toBeDefined();
    });

    it('rejects invalid plan', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/',
        payload: { plan: 'invalid' },
      });

      // ZodError does not set statusCode, so Fastify returns 500
      expect(response.statusCode).toBe(500);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes instance owned by user', async () => {
      const mockInstance = createMockInstance();
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'DELETE',
        url: '/inst_test123',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    it('returns 404 when instance not found', async () => {
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'DELETE',
        url: '/nonexistent',
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('POST /:id/start', () => {
    it('starts a stopped instance', async () => {
      const mockInstance = createMockInstance({
        status: 'stopped',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/start',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.message).toBe('Instance starting');
    });

    it('rejects starting a running instance', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/start',
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('POST /:id/stop', () => {
    it('stops a running instance', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/stop',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.message).toBe('Instance stopping');
    });
  });

  describe('POST /:id/restart', () => {
    it('restarts a running instance', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
        where: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/restart',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.message).toBe('Instance restarting');
    });

    it('rejects restarting a non-running instance', async () => {
      const mockInstance = createMockInstance({
        status: 'stopped',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/restart',
      });

      expect(response.statusCode).toBe(400);
    });

    it('rejects restarting instance without serverId', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: undefined,
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/restart',
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('POST /:id/stop edge cases', () => {
    it('rejects stopping a non-running instance', async () => {
      const mockInstance = createMockInstance({
        status: 'stopped',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/stop',
      });

      expect(response.statusCode).toBe(400);
    });

    it('rejects stopping instance without serverId', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: undefined,
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/stop',
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('POST /:id/start edge cases', () => {
    it('rejects starting instance without serverId', async () => {
      const mockInstance = createMockInstance({
        status: 'stopped',
        serverId: undefined,
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'POST',
        url: '/inst_test123/start',
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /:id/metrics', () => {
    it('returns metrics for running instance with serverId', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/metrics',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data).toBeDefined();
    });

    it('returns null data for non-running instance', async () => {
      const mockInstance = createMockInstance({
        status: 'stopped',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/metrics',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toBeNull();
    });

    it('returns null data for instance without serverId', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: undefined,
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/metrics',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toBeNull();
    });

    it('returns null data when metrics fetch throws', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverId: '123',
      });
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const services = app.services as unknown as {
        hetzner: { getServerMetrics: ReturnType<typeof vi.fn> };
      };
      services.hetzner.getServerMetrics.mockRejectedValueOnce(new Error('API error'));
      services.hetzner.getServerMetrics.mockRejectedValueOnce(new Error('API error'));

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/metrics',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toBeNull();
    });

    it('returns 404 for non-existent instance', async () => {
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/nonexistent/metrics',
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('GET /:id/activity', () => {
    it('returns activity logs for instance', async () => {
      const mockInstance = createMockInstance();
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
        orderBy: ReturnType<typeof vi.fn>;
      };
      // First limit call for instance lookup
      mockDb.limit.mockResolvedValueOnce([mockInstance]);
      // orderBy + limit for activity logs
      const mockLogs = [
        { id: 'log_1', action: 'instance.created', createdAt: new Date() },
        { id: 'log_2', action: 'instance.started', createdAt: new Date() },
      ];
      mockDb.limit.mockResolvedValueOnce(mockLogs);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/activity',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    it('returns 404 for non-existent instance', async () => {
      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/nonexistent/activity',
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
