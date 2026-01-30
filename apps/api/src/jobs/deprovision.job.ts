import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { instances } from '@clawdbot/db/schema';

export interface DeprovisionJobData {
  instanceId: string;
  serverId: string | null;
  volumeId: string | null;
}

export async function deprovisionWorker(
  data: DeprovisionJobData,
  app: FastifyInstance
): Promise<void> {
  const { instanceId, serverId, volumeId } = data;

  app.log.info({ instanceId, serverId, volumeId }, 'Starting instance deprovisioning');

  try {
    // Get instance
    const [instance] = await app.db
      .select()
      .from(instances)
      .where(eq(instances.id, instanceId))
      .limit(1);

    if (!instance) {
      app.log.warn({ instanceId }, 'Instance not found for deprovisioning');
      return;
    }

    // Close any active terminal connections
    app.services.terminal.closeAllConnectionsForInstance(instanceId);

    // Delete Hetzner volume (must detach first)
    if (volumeId) {
      try {
        await app.services.hetzner.detachVolume(parseInt(volumeId));
        await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait for detach
        await app.services.hetzner.deleteVolume(parseInt(volumeId));
        app.log.info({ instanceId, volumeId }, 'Volume deleted');
      } catch (error) {
        app.log.warn({ instanceId, volumeId, error }, 'Failed to delete volume');
      }
    }

    // Delete Hetzner server
    if (serverId) {
      try {
        await app.services.hetzner.deleteServer(parseInt(serverId));
        app.log.info({ instanceId, serverId }, 'Server deleted');
      } catch (error) {
        app.log.warn({ instanceId, serverId, error }, 'Failed to delete server');
      }
    }

    // Delete instance record
    await app.db.delete(instances).where(eq(instances.id, instanceId));

    app.log.info({ instanceId }, 'Instance deprovisioning completed');
  } catch (error) {
    app.log.error({ instanceId, error }, 'Instance deprovisioning failed');
    throw error;
  }
}
