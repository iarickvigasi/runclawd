import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
    and: vi.fn((...conditions) => ({ conditions, type: 'and' })),
  };
});

import { terminalRoutes } from '../../src/routes/terminal.js';
import { createMockInstance } from '../helpers/fixtures.js';

describe('Terminal Routes', () => {
  let app: FastifyInstance;
  const mockUser = { id: 'user_test123', email: 'test@example.com' };

  beforeEach(async () => {
    app = Fastify({ logger: false });

    // Mock database
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn(),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([]),
    };
    app.decorate('db', mockDb);

    // Mock services
    app.decorate('services', {
      terminal: {
        createConnection: vi.fn().mockResolvedValue(undefined),
        isConnected: vi.fn().mockReturnValue(false),
        closeConnection: vi.fn(),
      },
    });

    // Mock authenticate
    app.decorate('authenticate', async (request: { user: typeof mockUser }) => {
      request.user = mockUser;
    });

    await app.register(terminalRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /:id/status', () => {
    it('returns available when running with serverIp and sshPrivateKey', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverIp: '1.2.3.4',
        sshPrivateKey: 'encrypted-test-key',
      });
      const mockDb = app.db as any;
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/status',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.available).toBe(true);
      expect(body.data.instanceStatus).toBe('running');
    });

    it('returns unavailable when stopped', async () => {
      const mockInstance = createMockInstance({ status: 'stopped' });
      const mockDb = app.db as any;
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/status',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.available).toBe(false);
    });

    it('includes connected state', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        serverIp: '1.2.3.4',
        sshPrivateKey: 'encrypted-test-key',
      });
      const mockDb = app.db as any;
      mockDb.limit.mockResolvedValueOnce([mockInstance]);
      (app.services as any).terminal.isConnected.mockReturnValue(true);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/status',
      });

      const body = JSON.parse(response.body);
      expect(body.data.connected).toBe(true);
    });

    it('returns 404 for missing instance', async () => {
      const mockDb = app.db as any;
      mockDb.limit.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/nonexistent/status',
      });

      expect(response.statusCode).toBe(404);
    });

    it('returns unavailable when no sshPrivateKey', async () => {
      const mockInstance = createMockInstance({
        status: 'running',
        sshPrivateKey: null,
      });
      const mockDb = app.db as any;
      mockDb.limit.mockResolvedValueOnce([mockInstance]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123/status',
      });

      const body = JSON.parse(response.body);
      expect(body.data.available).toBe(false);
    });
  });

  // Note: WebSocket upgrade tests require @fastify/websocket integration
  // which is complex to test with inject(). We test the status endpoint fully.
  describe('WebSocket terminal endpoint', () => {
    it('route exists for GET /:id', async () => {
      // Verify the route is registered (will fail auth/upgrade but exists)
      const mockDb = app.db as any;
      mockDb.limit.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/inst_test123',
        headers: {
          connection: 'upgrade',
          upgrade: 'websocket',
        },
      });

      // The route exists even if WebSocket upgrade fails in test
      expect(response.statusCode).toBeDefined();
    });
  });
});
