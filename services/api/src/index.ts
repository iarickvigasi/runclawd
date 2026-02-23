import { clerkPlugin } from '@shikigami/auth/fastify';
import Fastify from 'fastify';
import pino from 'pino';
import { createDb } from './db/client.js';
import { loadApiEnv } from './env.js';
import { healthRoutes } from './routes/health.js';
import { userRoutes } from './routes/users.js';
import { webhookRoutes } from './routes/webhooks.js';
import { ConnectionRegistry } from './ws/connections.js';
import { wsRoutes } from './ws/handler.js';

const env = loadApiEnv();

const logger = pino({
  level: env.LOG_LEVEL,
  name: 'api',
});

// Initialize PostgreSQL connection and Drizzle
const { sql, db } = createDb(env.DATABASE_URL);

// Connection registry for WebSocket daemon connections
const registry = new ConnectionRegistry();

logger.info('API service starting');

const app = Fastify({ logger });

// Health route: NO auth (used by load balancers)
app.register(healthRoutes);

// Webhook route: NO Clerk auth (Clerk sends webhooks without session tokens)
// Uses verifyWebhook() for signature verification instead
app.register(webhookRoutes, { db });

// WebSocket route: token-based auth (NOT Clerk-protected)
// Daemon authentication is done via vpsPool.daemonToken, not Clerk JWT
app.register(wsRoutes, { db, registry });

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
