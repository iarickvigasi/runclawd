import pino from 'pino';
import { loadEnv } from './env.js';
import { DaemonConnection } from './connection.js';
import { CommandHandler } from './commands.js';
import { collectMetrics } from './telemetry.js';
import { collectFullStatus } from './telemetry.js';
import { startAskEndpoint } from './ask-endpoint.js';
import type { CentralMessage } from '@shikigami/types';

// Load and validate environment
const env = loadEnv();

// Create structured logger
const logger = pino({
  level: env.LOG_LEVEL,
  name: 'shikigami-daemon',
});

logger.info(
  { serverId: env.SERVER_ID, apiUrl: env.CENTRAL_API_URL },
  'Starting Shikigami phone-home daemon',
);

// Create connection to central API
const connection = new DaemonConnection(
  env.CENTRAL_API_URL,
  env.DAEMON_TOKEN,
  env.SERVER_ID,
  env.HEARTBEAT_INTERVAL_MS,
  logger,
);

// Create command handler
const commandHandler = new CommandHandler(logger);

// Wire command handler: dispatch incoming commands and send results back
connection.onCommand(async (msg: CentralMessage) => {
  switch (msg.type) {
    case 'configure': {
      const result = await commandHandler.handleConfigure(
        msg.commandId,
        msg.config,
      );
      connection.sendCommandResult(msg.commandId, result.ok, undefined, result.error);
      break;
    }
    case 'health_check': {
      const result = await commandHandler.handleHealthCheck(msg.commandId);
      connection.sendCommandResult(msg.commandId, result.ok, result.data);
      break;
    }
    case 'update': {
      const result = await commandHandler.handleUpdate(
        msg.commandId,
        msg.packages,
      );
      connection.sendCommandResult(msg.commandId, result.ok, undefined, result.error);
      break;
    }
    case 'update_ssh_keys': {
      const result = await commandHandler.handleUpdateSshKeys(
        msg.commandId,
        msg.keys,
      );
      connection.sendCommandResult(msg.commandId, result.ok, undefined, result.error);
      break;
    }
    case 'shutdown': {
      await commandHandler.handleShutdown(msg.commandId, msg.reason);
      break;
    }
  }
});

// Start telemetry interval: collect metrics and send via heartbeat
const telemetryTimer = setInterval(() => {
  const metrics = collectMetrics();
  connection.sendTelemetry(metrics);
}, env.HEARTBEAT_INTERVAL_MS);

// Start status interval: collect service status every 60 seconds
const statusTimer = setInterval(async () => {
  const status = await collectFullStatus();
  connection.sendStatus(status);
}, 60000);

// Start the Caddy ask endpoint
const askServer = startAskEndpoint(env.ASK_ENDPOINT_PORT, logger);

// Connect to central API
connection.connect();

// Graceful shutdown on SIGTERM/SIGINT
function shutdown(signal: string): void {
  logger.info({ signal }, 'Received %s, shutting down', signal);

  clearInterval(telemetryTimer);
  clearInterval(statusTimer);
  connection.close();
  askServer.close(() => {
    logger.info('Ask endpoint closed');
    process.exit(0);
  });

  // Force exit after 5 seconds if graceful close hangs
  setTimeout(() => {
    logger.warn('Graceful shutdown timeout, forcing exit');
    process.exit(1);
  }, 5000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
