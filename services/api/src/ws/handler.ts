import websocket from '@fastify/websocket';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { FastifyInstance } from 'fastify';
import type pino from 'pino';
import type * as schema from '../db/schema.js';
import { vpsPool } from '../db/schema.js';
import { alertOperator } from './alerting.js';
import type { ConnectionRegistry } from './connections.js';
import { parseDaemonMessage } from './protocol.js';

interface WsRouteOptions {
  db: PostgresJsDatabase<typeof schema>;
  registry: ConnectionRegistry;
}

/** Disconnect timeout in ms before marking VPS unhealthy. */
const DISCONNECT_TIMEOUT_MS = 60_000;

/** Active disconnect timers, keyed by serverId. */
const disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * WebSocket route handler for VPS daemon phone-home connections.
 * Registers at GET /ws/daemon with token-based authentication.
 */
export async function wsRoutes(
  fastify: FastifyInstance,
  opts: WsRouteOptions,
) {
  const { db, registry } = opts;

  await fastify.register(websocket);

  fastify.get(
    '/ws/daemon',
    { websocket: true },
    async (socket, request) => {
      const log = (request.log as pino.Logger).child({
        route: '/ws/daemon',
      });

      let authenticatedServerId: string | null = null;

      socket.on('message', async (rawData) => {
        const raw =
          typeof rawData === 'string' ? rawData : rawData.toString();
        const parsed = parseDaemonMessage(raw);

        if (!parsed.ok) {
          log.warn(
            { error: parsed.error },
            'Invalid daemon message received',
          );
          return;
        }

        const msg = parsed.data;

        switch (msg.type) {
          case 'register': {
            // Validate token against vps_pool.daemonToken
            const rows = await db
              .select()
              .from(vpsPool)
              .where(eq(vpsPool.daemonToken, msg.token));

            if (rows.length === 0) {
              log.warn(
                { serverId: msg.serverId },
                'Invalid daemon token -- closing connection',
              );
              socket.close(4001, 'Invalid daemon token');
              return;
            }

            const vps = rows[0];
            authenticatedServerId = msg.serverId;

            // Clear any existing disconnect timer for this server
            const existingTimer = disconnectTimers.get(msg.serverId);
            if (existingTimer) {
              clearTimeout(existingTimer);
              disconnectTimers.delete(msg.serverId);
            }

            // Register connection
            registry.register(msg.serverId, socket);

            // Update VPS status: if provisioning/warming, move to available
            if (
              vps.status === 'provisioning' ||
              vps.status === 'warming'
            ) {
              await db
                .update(vpsPool)
                .set({ status: 'available' })
                .where(eq(vpsPool.serverId, msg.serverId));
            }

            // If previously unhealthy and reconnecting, restore to available
            if (vps.status === 'unhealthy') {
              await db
                .update(vpsPool)
                .set({ status: 'available' })
                .where(eq(vpsPool.serverId, msg.serverId));
            }

            log.info(
              { serverId: msg.serverId, provider: vps.provider },
              'Daemon registered successfully',
            );
            break;
          }

          case 'heartbeat': {
            if (!authenticatedServerId) {
              log.warn('Heartbeat received before registration');
              return;
            }

            // Update lastHeartbeat in DB
            await db
              .update(vpsPool)
              .set({ lastHeartbeat: new Date() })
              .where(eq(vpsPool.serverId, authenticatedServerId));

            // Update in-memory registry
            registry.updateHeartbeat(authenticatedServerId);

            log.debug(
              { serverId: authenticatedServerId },
              'Heartbeat received',
            );
            break;
          }

          case 'status': {
            if (!authenticatedServerId) {
              log.warn('Status received before registration');
              return;
            }

            log.info(
              {
                serverId: authenticatedServerId,
                openclaw: msg.openclaw,
                caddy: msg.caddy,
                webApp: msg.webApp,
              },
              'Service status report',
            );

            // If any service is failed, log warning (automated action deferred per user decision)
            if (
              msg.openclaw === 'failed' ||
              msg.caddy === 'failed' ||
              msg.webApp === 'failed'
            ) {
              log.warn(
                {
                  serverId: authenticatedServerId,
                  openclaw: msg.openclaw,
                  caddy: msg.caddy,
                  webApp: msg.webApp,
                },
                'One or more services in failed state -- automated recovery deferred',
              );
            }
            break;
          }

          case 'command_result': {
            if (!authenticatedServerId) {
              log.warn('Command result received before registration');
              return;
            }

            log.info(
              {
                serverId: authenticatedServerId,
                commandId: msg.commandId,
                ok: msg.ok,
                error: msg.error,
              },
              'Command result received',
            );
            break;
          }
        }
      });

      socket.on('close', () => {
        if (!authenticatedServerId) {
          return;
        }

        const serverId = authenticatedServerId;
        log.info({ serverId }, 'Daemon disconnected');

        // Remove from registry
        registry.remove(serverId);

        // Start 60-second disconnect timer
        const timer = setTimeout(async () => {
          disconnectTimers.delete(serverId);

          // If the server reconnected in the meantime, skip
          if (registry.isConnected(serverId)) {
            return;
          }

          log.warn(
            { serverId },
            'Disconnect timeout expired -- marking VPS unhealthy',
          );

          // Mark as unhealthy in DB
          await db
            .update(vpsPool)
            .set({ status: 'unhealthy' })
            .where(eq(vpsPool.serverId, serverId));

          // Fetch VPS info for the alert
          const rows = await db
            .select()
            .from(vpsPool)
            .where(eq(vpsPool.serverId, serverId));

          const vps = rows[0];

          // Alert operator
          await alertOperator({
            type: 'disconnect',
            serverId,
            ipv4: vps?.ipv4 ?? undefined,
            lastHeartbeat: vps?.lastHeartbeat ?? undefined,
          });
        }, DISCONNECT_TIMEOUT_MS);

        disconnectTimers.set(serverId, timer);
      });

      socket.on('error', (error) => {
        log.error(
          { error, serverId: authenticatedServerId },
          'WebSocket error',
        );
      });
    },
  );
}

/**
 * Export for testing: access to disconnect timers and timeout constant.
 */
export { DISCONNECT_TIMEOUT_MS, disconnectTimers };
