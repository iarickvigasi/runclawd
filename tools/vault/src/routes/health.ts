import { Hono } from 'hono';

const health = new Hono();

const startTime = Date.now();

health.get('/health', (c) => {
  return c.json({
    ok: true,
    data: {
      service: 'vault',
      version: '1.0.0',
      uptime: (Date.now() - startTime) / 1000,
      timestamp: new Date().toISOString(),
    },
  });
});

export { health };
