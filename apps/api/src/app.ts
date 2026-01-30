import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import rawBody from 'fastify-raw-body';

import { databasePlugin } from './plugins/database.js';
import { redisPlugin } from './plugins/redis.js';
import { servicesPlugin } from './plugins/services.js';
import { authPlugin } from './plugins/auth.js';

import { healthRoutes } from './routes/health.js';
import { instanceRoutes } from './routes/instances.js';
import { terminalRoutes } from './routes/terminal.js';
import { billingRoutes } from './routes/billing.js';
import { webhookRoutes } from './routes/webhooks.js';

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      transport:
        process.env.NODE_ENV === 'development'
          ? {
              target: 'pino-pretty',
              options: {
                colorize: true,
              },
            }
          : undefined,
    },
    // Enable request ID generation
    genReqId: (req) => {
      return (req.headers['x-request-id'] as string) || crypto.randomUUID();
    },
    requestIdHeader: 'x-request-id',
    requestIdLogLabel: 'requestId',
  });

  // Add request ID to response headers
  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  // Log request start with context
  app.addHook('onRequest', async (request) => {
    request.log.info(
      {
        method: request.method,
        url: request.url,
        userAgent: request.headers['user-agent'],
      },
      'Request started'
    );
  });

  // Log request completion with timing
  app.addHook('onResponse', async (request, reply) => {
    const userId = request.user?.id;
    request.log.info(
      {
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        responseTime: reply.elapsedTime,
        ...(userId && { userId }),
      },
      'Request completed'
    );
  });

  // Register CORS
  await app.register(cors, {
    origin: process.env.CORS_ORIGIN || 'http://localhost:6100',
    credentials: true,
  });

  // Register rate limiting
  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // Register WebSocket support
  await app.register(websocket);

  // Register raw body support for webhooks
  await app.register(rawBody, {
    runFirst: true,
    global: false,
  });

  // Register plugins
  await app.register(databasePlugin);
  await app.register(redisPlugin);
  await app.register(servicesPlugin);
  await app.register(authPlugin);

  // Register routes
  await app.register(healthRoutes);
  await app.register(instanceRoutes, { prefix: '/api/instances' });
  await app.register(terminalRoutes, { prefix: '/api/terminal' });
  await app.register(billingRoutes, { prefix: '/api/billing' });
  await app.register(webhookRoutes, { prefix: '/api/webhooks' });

  // Admin routes (dev only)
  if (process.env.NODE_ENV !== 'production') {
    const { adminRoutes } = await import('./routes/admin.js');
    await app.register(adminRoutes, { prefix: '/api/admin' });
  }

  // Global error handler
  app.setErrorHandler((error, request, reply) => {
    const userId = request.user?.id;
    request.log.error(
      {
        err: error,
        method: request.method,
        url: request.url,
        ...(userId && { userId }),
      },
      'Request error'
    );

    const statusCode = (error as { statusCode?: number }).statusCode || 500;
    const message =
      statusCode === 500
        ? 'Internal Server Error'
        : error instanceof Error
          ? error.message
          : String(error);

    reply.status(statusCode).send({
      success: false,
      error: {
        code: (error as { code?: string }).code || 'INTERNAL_ERROR',
        message,
        requestId: request.id,
      },
    });
  });

  return app;
}
