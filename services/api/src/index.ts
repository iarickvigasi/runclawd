import { clerkPlugin } from '@shikigami/auth/fastify';
import Fastify from 'fastify';
import pino from 'pino';
import { createDb } from './db/client.js';
import { loadApiEnv } from './env.js';
import { healthRoutes } from './routes/health.js';
import { userRoutes } from './routes/users.js';
import { webhookRoutes } from './routes/webhooks.js';

const env = loadApiEnv();

const logger = pino({
  level: env.LOG_LEVEL,
  name: 'api',
});

// Initialize PostgreSQL connection and Drizzle
const { sql, db } = createDb(env.DATABASE_URL);

logger.info('API service starting');

const app = Fastify({ logger });

// Health route: NO auth (used by load balancers)
app.register(healthRoutes);

// Webhook route: NO Clerk auth (Clerk sends webhooks without session tokens)
// Uses verifyWebhook() for signature verification instead
app.register(webhookRoutes, { db });

// Protected routes: scoped under Clerk plugin for JWT validation
app.register(async (protectedScope) => {
  protectedScope.register(clerkPlugin, {
    publishableKey: env.CLERK_PUBLISHABLE_KEY,
    secretKey: env.CLERK_SECRET_KEY,
  });
  protectedScope.register(userRoutes, { db });
});

// Start server
const start = async () => {
  try {
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
    logger.info({ port: env.PORT }, 'API service listening');
  } catch (e) {
    logger.error(e, 'Failed to start API service');
    process.exit(1);
  }
};

// Graceful shutdown
const shutdown = async () => {
  logger.info('Shutting down API service');
  await app.close();
  await sql.end();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

start();
