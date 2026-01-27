import type { FastifyInstance } from 'fastify';
import { eq, and, ne, isNotNull } from 'drizzle-orm';
import { instances } from '@clawdbot/db/schema';

export async function monitorWorker(_data: unknown, app: FastifyInstance): Promise<void> {
  app.log.debug('Running health check monitor');

  try {
    // Get all running instances
    const runningInstances = await app.db
      .select()
      .from(instances)
      .where(
        and(eq(instances.status, 'running'), isNotNull(instances.tailscaleIp))
      );

    for (const instance of runningInstances) {
      try {
        const hostname = `clawdbot-${instance.customerId}`;
        const isOnline = await app.services.tailscale.isDeviceOnline(hostname);

        if (!isOnline) {
          app.log.warn({ instanceId: instance.id }, 'Instance offline in Tailscale');

          // Check Hetzner server status
          if (instance.serverId) {
            const server = await app.services.hetzner.getServer(parseInt(instance.serverId));

            if (!server) {
              app.log.error({ instanceId: instance.id }, 'Server not found in Hetzner');
              await app.db
                .update(instances)
                .set({ status: 'error', errorMessage: 'Server not found' })
                .where(eq(instances.id, instance.id));
            } else if (server.status === 'off') {
              app.log.info({ instanceId: instance.id }, 'Server is powered off');
              await app.db
                .update(instances)
                .set({ status: 'stopped' })
                .where(eq(instances.id, instance.id));
            }
          }
        }
      } catch (error) {
        app.log.error({ instanceId: instance.id, error }, 'Error checking instance health');
      }
    }

    // Check starting/stopping instances for status changes
    const transitioningInstances = await app.db
      .select()
      .from(instances)
      .where(
        and(
          ne(instances.status, 'pending'),
          ne(instances.status, 'running'),
          ne(instances.status, 'stopped'),
          ne(instances.status, 'error')
        )
      );

    for (const instance of transitioningInstances) {
      if (!instance.serverId) continue;

      try {
        const server = await app.services.hetzner.getServer(parseInt(instance.serverId));

        if (!server) continue;

        if (instance.status === 'starting' && server.status === 'running') {
          // Check if Tailscale is online
          const hostname = `clawdbot-${instance.customerId}`;
          const isOnline = await app.services.tailscale.isDeviceOnline(hostname);

          if (isOnline) {
            await app.db
              .update(instances)
              .set({ status: 'running' })
              .where(eq(instances.id, instance.id));
            app.log.info({ instanceId: instance.id }, 'Instance now running');
          }
        } else if (instance.status === 'stopping' && server.status === 'off') {
          await app.db
            .update(instances)
            .set({ status: 'stopped' })
            .where(eq(instances.id, instance.id));
          app.log.info({ instanceId: instance.id }, 'Instance now stopped');
        }
      } catch (error) {
        app.log.error({ instanceId: instance.id, error }, 'Error checking transitioning instance');
      }
    }
  } catch (error) {
    app.log.error({ error }, 'Monitor job failed');
    throw error;
  }
}
