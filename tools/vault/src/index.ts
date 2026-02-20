import { drizzle } from 'drizzle-orm/postgres-js';
import { Hono } from 'hono';
import pino from 'pino';
import postgres from 'postgres';
import { loadVaultEnv } from './env.js';
import { credentialRoutes } from './routes/credentials.js';
import { health } from './routes/health.js';

const env = loadVaultEnv();

// Validate master key: must be 64 hex chars (32 bytes)
if (!/^[0-9a-fA-F]{64}$/.test(env.VAULT_MASTER_KEY)) {
  throw new Error(
    'VAULT_MASTER_KEY must be exactly 64 hex characters (32 bytes). Generate one with: openssl rand -hex 32',
  );
}

const masterKey = Buffer.from(env.VAULT_MASTER_KEY, 'hex');

const logger = pino({
  level: env.LOG_LEVEL,
  name: 'vault',
});

// Initialize PostgreSQL connection and Drizzle
const sql = postgres(env.DATABASE_URL);
const db = drizzle(sql);

logger.info('Vault service starting');

// Create Hono app
const app = new Hono();

// Auth middleware -- shared secret bearer token (skip for health endpoint)
app.use('*', async (c, next) => {
  if (c.req.path === '/health') {
    return next();
  }

  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'AUTH_FAILED',
          message: 'Missing or invalid Authorization header',
        },
      },
      401,
    );
  }

  const token = authHeader.slice(7);
  if (token !== env.INTERNAL_AUTH_SECRET) {
    return c.json(
      {
        ok: false,
        error: { code: 'AUTH_FAILED', message: 'Invalid authentication token' },
      },
      401,
    );
  }

  return next();
});

// Inject db and masterKey into Hono context for route handlers
app.use('/credentials/*', async (c, next) => {
  c.set('db' as never, db as never);
  c.set('masterKey' as never, masterKey as never);
  return next();
});

// Mount routes
app.route('/', health);
app.route('/credentials', credentialRoutes);

logger.info({ port: env.PORT }, 'Vault service listening');

// Graceful shutdown
const shutdown = async () => {
  logger.info('Shutting down vault service');
  await sql.end();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default {
  port: env.PORT,
  fetch: app.fetch,
};
