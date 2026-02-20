import { Hono } from 'hono';
import { bearerAuth } from 'hono/bearer-auth';
import pino from 'pino';
import { loadConfig } from './env.js';
import { OpenClawClient } from './openclaw/client.js';
import { createChatRoutes } from './routes/chat.js';
import { createHealthRoutes } from './routes/health.js';

// Load and validate env config -- fails fast if required vars are missing
const env = loadConfig();

// Reject 'latest' as OpenClaw image tag (enforced by Zod schema, but double-check)
if (env.OPENCLAW_IMAGE_TAG === 'latest') {
  throw new Error(
    'OPENCLAW_IMAGE_TAG must be a specific version tag, never "latest"',
  );
}

// Structured JSON logger
const logger = pino({
  level: env.LOG_LEVEL,
  name: 'agent-client',
});

logger.info(
  { openclawImageTag: env.OPENCLAW_IMAGE_TAG, port: env.PORT },
  'Starting agent-client service',
);

// Create OpenClaw client with pinned version and health timeout
const client = new OpenClawClient(
  env.OPENCLAW_IMAGE_TAG,
  env.HEALTH_TIMEOUT_MS,
);

// Create Hono app
const app = new Hono();

// Health endpoint -- no auth required (used by load balancers)
const healthRoutes = createHealthRoutes(env);
app.route('/', healthRoutes);

// Protected routes -- shared secret auth
app.use('/*', bearerAuth({ token: env.INTERNAL_AUTH_SECRET }));

// Chat and tool invocation routes
const chatRoutes = createChatRoutes(client, env);
app.route('/', chatRoutes);

// Start server
const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

logger.info(
  { port: server.port, openclawImageTag: env.OPENCLAW_IMAGE_TAG },
  'Agent-client service started',
);

// Graceful shutdown
const shutdown = () => {
  logger.info('Shutting down agent-client service');
  server.stop();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default app;
