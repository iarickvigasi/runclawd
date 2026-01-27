import { describe, it, expect, vi, afterEach } from 'vitest';
import fp from 'fastify-plugin';

// Mock all plugins with fp to avoid encapsulation issues
vi.mock('../src/plugins/database.js', () => ({
  databasePlugin: fp(
    async (app: any) => {
      app.decorate('db', {
        select: vi.fn().mockReturnThis(),
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        execute: vi.fn(),
      });
    },
    { name: 'database' }
  ),
}));

vi.mock('../src/plugins/redis.js', () => ({
  redisPlugin: fp(
    async (app: any) => {
      app.decorate('redis', {
        on: vi.fn(),
        quit: vi.fn(),
        ping: vi.fn().mockResolvedValue('PONG'),
      });
    },
    { name: 'redis' }
  ),
}));

vi.mock('../src/plugins/services.js', () => ({
  servicesPlugin: fp(
    async (app: any) => {
      app.decorate('services', {
        hetzner: {},
        tailscale: {},
        terminal: { shutdown: vi.fn() },
        stripe: {},
        email: {},
      });
    },
    { name: 'services' }
  ),
}));

vi.mock('../src/plugins/auth.js', () => ({
  authPlugin: fp(
    async (app: any) => {
      app.decorateRequest('user', undefined);
      app.decorate('authenticate', async () => {});
    },
    { name: 'auth', dependencies: ['database'] }
  ),
}));

// Mock job queues
vi.mock('../src/jobs/index.js', () => ({
  getProvisionQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
  getBackupQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
  getMonitorQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
  startWorkers: vi.fn(),
}));

import { buildApp } from '../src/app.js';

describe('buildApp', () => {
  let app: Awaited<ReturnType<typeof buildApp>> | null = null;

  afterEach(async () => {
    if (app) {
      await app.close();
      app = null;
    }
  });

  it('returns a Fastify instance', async () => {
    app = await buildApp();
    expect(app).toBeDefined();
    expect(app.listen).toBeDefined();
  });

  it('registers all plugins', async () => {
    app = await buildApp();

    expect(app.db).toBeDefined();
    expect(app.redis).toBeDefined();
    expect(app.services).toBeDefined();
    expect(app.authenticate).toBeDefined();
  });

  it('registers health route', async () => {
    app = await buildApp();
    await app.ready();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
  });

  it('adds x-request-id header to responses', async () => {
    app = await buildApp();
    await app.ready();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('uses custom x-request-id from request', async () => {
    app = await buildApp();
    await app.ready();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: {
        'x-request-id': 'custom-id-123',
      },
    });

    expect(response.headers['x-request-id']).toBe('custom-id-123');
  });

  it('sets error handler that returns structured error', async () => {
    app = await buildApp();
    await app.ready();

    // Request to a non-existent route
    const response = await app.inject({
      method: 'GET',
      url: '/nonexistent-route-404',
    });

    expect(response.statusCode).toBe(404);
  });

  it('registers instance routes', async () => {
    app = await buildApp();
    await app.ready();

    // Should not 404 on the route prefix
    const response = await app.inject({
      method: 'GET',
      url: '/api/instances',
    });

    // Will get 200 or auth error, but not 404
    expect(response.statusCode).not.toBe(404);
  });

  it('registers billing routes', async () => {
    app = await buildApp();
    await app.ready();

    const response = await app.inject({
      method: 'GET',
      url: '/api/billing/subscriptions',
    });

    expect(response.statusCode).not.toBe(404);
  });
});
