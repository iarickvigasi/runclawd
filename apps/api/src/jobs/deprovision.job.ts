import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { instances } from '@clawdbot/db/schema';

export interface DeprovisionJobData {
  instanceId: string;
  serverId: string | null;
  volumeId: string | null;
}

/**
 * Fall back to direct HetznerService calls for legacy pre-Phase-3 instances
 * or when Go provisioner doesn't have a record of the instance.
 */
async function hetznerFallbackCleanup(
  app: FastifyInstance,
  instanceId: string,
  serverId: string | null,
  volumeId: string | null
): Promise<void> {
  // Delete Hetzner volume (must detach first)
  if (volumeId) {
    try {
      await app.services.hetzner.detachVolume(parseInt(volumeId));
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait for detach
      await app.services.hetzner.deleteVolume(parseInt(volumeId));
      app.log.info({ instanceId, volumeId }, 'Volume deleted (fallback)');
    } catch (error) {
      app.log.warn({ instanceId, volumeId, error }, 'Failed to delete volume (fallback)');
    }
  }

  // Delete Hetzner server
  if (serverId) {
    try {
      await app.services.hetzner.deleteServer(parseInt(serverId));
      app.log.info({ instanceId, serverId }, 'Server deleted (fallback)');
    } catch (error) {
      app.log.warn({ instanceId, serverId, error }, 'Failed to delete server (fallback)');
    }
  }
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

    // Try Go provisioner first
    try {
      await app.services.provisioner.deprovision(instanceId);
      app.log.info({ instanceId }, 'Deprovisioned via Go provisioner');
    } catch (goError) {
      // Fall back to direct HetznerService for legacy instances or Go service unavailability
      const errorMessage = goError instanceof Error ? goError.message : String(goError);
      if (errorMessage.includes('404') || errorMessage.toLowerCase().includes('not found')) {
        app.log.info({ instanceId }, 'Go provisioner returned 404, falling back to HetznerService');
        await hetznerFallbackCleanup(app, instanceId, serverId, volumeId);
      } else {
        // Unexpected error — still try HetznerService fallback as best effort
        app.log.warn(
          { instanceId, error: errorMessage },
          'Go provisioner deprovision failed, falling back to HetznerService'
        );
        await hetznerFallbackCleanup(app, instanceId, serverId, volumeId);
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
