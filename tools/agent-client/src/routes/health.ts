import { Hono } from 'hono';
import type { Env } from '../env.js';

/**
 * Service health endpoint.
 * Reports the agent-client's own health status including pinned OpenClaw version.
 * No auth required -- used by load balancers and orchestrators.
 */
export function createHealthRoutes(env: Env): Hono {
  const app = new Hono();

  app.get('/health', (c) => {
    return c.json({
      ok: true,
      data: {
        service: 'agent-client',
        version: '1.0.0',
        openclawImageTag: env.OPENCLAW_IMAGE_TAG,
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
    });
  });

  return app;
}
