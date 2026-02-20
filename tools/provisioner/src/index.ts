import { errorResponse } from '@shikigami/types';
import { Hono } from 'hono';
import pino from 'pino';
import { loadConfig } from './env.js';
import { DigitalOceanProvider } from './providers/digitalocean.js';
import { HetznerProvider } from './providers/hetzner.js';
import type { CloudProvider } from './providers/interface.js';
import { health } from './routes/health.js';
import { servers } from './routes/servers.js';

const env = loadConfig();

const logger = pino({
  name: 'provisioner',
  level: env.LOG_LEVEL,
});

/**
 * Create the appropriate provider based on configuration.
 */
function createProvider(): CloudProvider {
  switch (env.DEFAULT_PROVIDER) {
    case 'hetzner':
      return new HetznerProvider(env.HETZNER_API_TOKEN);
    case 'digitalocean': {
      if (!env.DIGITALOCEAN_API_TOKEN) {
        throw new Error(
          'DIGITALOCEAN_API_TOKEN is required when DEFAULT_PROVIDER is digitalocean',
        );
      }
      return new DigitalOceanProvider(env.DIGITALOCEAN_API_TOKEN);
    }
  }
}

const provider = createProvider();
logger.info({ provider: provider.name }, 'Initialized cloud provider');

const app = new Hono<{
  Variables: {
    provider: CloudProvider;
  };
}>();

// Health endpoint -- no auth required
app.route('/', health);

// Auth middleware for all other routes
app.use('*', async (c, next) => {
  // Skip auth for health endpoint (already mounted)
  if (c.req.path === '/health') {
    return next();
  }

  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      errorResponse('AUTH_FAILED', 'Missing or invalid Authorization header'),
      401,
    );
  }

  const token = authHeader.slice(7);
  if (token !== env.AUTH_SECRET) {
    return c.json(
      errorResponse('AUTH_FAILED', 'Invalid authentication token'),
      401,
    );
  }

  return next();
});

// Provider middleware -- inject provider into context
app.use('*', async (c, next) => {
  c.set('provider', provider);
  return next();
});

// Mount server and job routes
app.route('/', servers);

// Global error handler
app.onError((error, c) => {
  logger.error({ err: error }, 'Unhandled error');
  return c.json(
    errorResponse('INTERNAL_ERROR', 'An unexpected error occurred'),
    500,
  );
});

// Start server
const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

logger.info(
  { port: env.PORT, provider: provider.name },
  'Provisioner service started',
);

// Graceful shutdown
function shutdown() {
  logger.info('Shutting down provisioner service');
  server.stop();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export { app };
