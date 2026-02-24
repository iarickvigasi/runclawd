import cors from '@fastify/cors';
import { clerkPlugin } from '@shikigami/auth/fastify';
import Fastify from 'fastify';
import pino from 'pino';
import { createDb } from './db/client.js';
import { loadApiEnv } from './env.js';
import { PoolManager } from './pool/manager.js';
import { ProvisionerClient } from './pool/provisioner-client.js';
import { healthRoutes } from './routes/health.js';
import { onboardingRoutes } from './routes/onboarding.js';
import { poolRoutes } from './routes/pool.js';
import { userRoutes } from './routes/users.js';
import { webhookRoutes } from './routes/webhooks.js';
import { OnboardingOrchestrator } from './services/onboarding-orchestrator.js';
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

// CORS: Allow requests from the web service domain
// Registered before all routes to handle preflight for all endpoints
app.register(cors, {
  origin: env.WEB_URL || true, // Allow WEB_URL origin, or all origins in dev
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});

// Health route: NO auth (used by load balancers)
app.register(healthRoutes);

// Webhook route: NO Clerk auth (Clerk sends webhooks without session tokens)
// Uses verifyWebhook() for signature verification instead
app.register(webhookRoutes, { db });

// WebSocket route: token-based auth (NOT Clerk-protected)
// Daemon authentication is done via vpsPool.daemonToken, not Clerk JWT
app.register(wsRoutes, { db, registry });

// Pool management: provisioner client + pool manager
const provisionerClient = new ProvisionerClient(
  env.PROVISIONER_URL,
  env.PROVISIONER_AUTH_SECRET,
);

const poolManager = new PoolManager(
  db,
  provisionerClient,
  {
    targetSize: env.POOL_TARGET_SIZE,
    snapshotId: env.POOL_SNAPSHOT_ID ?? '',
    region: env.POOL_REGION,
    sshKeyIds: env.POOL_SSH_KEY_IDS
      ? env.POOL_SSH_KEY_IDS.split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
  },
  logger,
);

// Pool routes: internal auth (NOT Clerk-protected)
app.register(poolRoutes, {
  poolManager,
  internalAuthSecret: env.INTERNAL_AUTH_SECRET,
});

// Onboarding orchestrator: chains VPS claim -> slug -> DNS -> config -> email
const orchestrator = new OnboardingOrchestrator({
  db,
  poolManager,
  registry,
  env,
  logger,
});

// Protected routes: scoped under Clerk plugin for JWT validation
app.register(async (protectedScope) => {
  protectedScope.register(clerkPlugin, {
    publishableKey: env.CLERK_PUBLISHABLE_KEY,
    secretKey: env.CLERK_SECRET_KEY,
  });
  protectedScope.register(userRoutes, { db });
  protectedScope.register(onboardingRoutes, { db, orchestrator });
});

// Start server
const start = async () => {
  try {
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
    logger.info({ port: env.PORT }, 'API service listening');

    // Startup pool replenishment (fire-and-forget)
    // Only run if a golden snapshot ID is configured (otherwise nothing to provision from)
    if (env.POOL_SNAPSHOT_ID) {
      poolManager.checkAndReplenish().catch((e) => {
        logger.error(e, 'Startup pool replenishment failed');
      });
    } else {
      logger.info(
        'POOL_SNAPSHOT_ID not set -- skipping startup pool replenishment',
      );
    }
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
