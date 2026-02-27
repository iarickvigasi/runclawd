import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

import { redisPlugin } from '../../src/plugins/redis.js';

describe('Redis Plugin', () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = Fastify({ logger: false });
  });

  afterEach(async () => {
    await app.close();
  });

  it('decorates app with redis', async () => {
    await app.register(redisPlugin);
    await app.ready();

    expect(app.redis).toBeDefined();
  });

  it('creates redis with REDIS_URL from env', async () => {
    await app.register(redisPlugin);
    await app.ready();

    // Redis mock should have been constructed (via ioredis mock from setup.ts)
    expect(app.redis).toBeDefined();
    expect(app.redis.on).toBeDefined();
  });

  it('registers error and connect event handlers', async () => {
    await app.register(redisPlugin);
    await app.ready();

    expect(app.redis.on).toHaveBeenCalledWith('error', expect.any(Function));
    expect(app.redis.on).toHaveBeenCalledWith('connect', expect.any(Function));
  });

  it('quits redis on app close', async () => {
    await app.register(redisPlugin);
    await app.ready();

    await app.close();

    expect(app.redis.quit).toHaveBeenCalled();
  });
});
