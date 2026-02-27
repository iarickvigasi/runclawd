import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

import { healthRoutes } from '../../src/routes/health.js';

describe('Health Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = Fastify({ logger: false });

    // Mock database
    app.decorate('db', {
      execute: vi.fn().mockResolvedValue([{ '1': 1 }]),
    });

    // Mock redis
    app.decorate('redis', {
      ping: vi.fn().mockResolvedValue('PONG'),
    });

    await app.register(healthRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('returns status, timestamp, and version', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('ok');
      expect(body.timestamp).toBeDefined();
      expect(body.version).toBeDefined();
    });
  });

  describe('GET /ready', () => {
    it('succeeds when all dependencies are healthy', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/ready',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('ok');
    });

    it('returns error status when database is down', async () => {
      (app.db as any).execute.mockRejectedValueOnce(new Error('Connection refused'));

      const response = await app.inject({
        method: 'GET',
        url: '/ready',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('error');
      expect(body.message).toBe('Database connection failed');
    });

    it('returns error status when redis is down', async () => {
      (app.redis as any).ping.mockRejectedValueOnce(new Error('Connection refused'));

      const response = await app.inject({
        method: 'GET',
        url: '/ready',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('error');
      expect(body.message).toBe('Redis connection failed');
    });
  });
});
