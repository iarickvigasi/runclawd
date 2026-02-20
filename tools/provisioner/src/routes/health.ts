import { successResponse } from '@shikigami/types';
import { Hono } from 'hono';

const health = new Hono();

health.get('/health', (c) => {
  return c.json(
    successResponse({
      service: 'provisioner',
      version: '1.0.0',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }),
  );
});

export { health };
