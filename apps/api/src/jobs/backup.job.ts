import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { instances, activityLogs } from '@clawdbot/db/schema';

export interface BackupJobData {
  instanceId: string;
}

export async function backupWorker(data: BackupJobData, app: FastifyInstance): Promise<void> {
  const { instanceId } = data;

  app.log.info({ instanceId }, 'Starting backup');

  try {
    // Get instance
    const [instance] = await app.db
      .select()
      .from(instances)
      .where(eq(instances.id, instanceId))
      .limit(1);

    if (!instance) {
      app.log.warn({ instanceId }, 'Instance not found for backup');
      return;
    }

    if (instance.status !== 'running' || !instance.serverIp) {
      app.log.info({ instanceId }, 'Instance not running, skipping backup');
      return;
    }

    // Log backup started
    await app.db.insert(activityLogs).values({
      instanceId,
      userId: instance.userId,
      action: 'backup.started',
    });

    // TODO: Implement actual backup logic
    // This would typically:
    // 1. SSH into the VM via direct SSH (port 22)
    // 2. Run restic backup to Hetzner Storage Box
    // 3. Verify backup integrity

    // For now, simulate backup
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Log backup completed
    await app.db.insert(activityLogs).values({
      instanceId,
      userId: instance.userId,
      action: 'backup.completed',
      details: { timestamp: new Date().toISOString() },
    });

    app.log.info({ instanceId }, 'Backup completed');
  } catch (error) {
    app.log.error({ instanceId, error }, 'Backup failed');

    // Get instance for user ID
    const [instance] = await app.db
      .select()
      .from(instances)
      .where(eq(instances.id, instanceId))
      .limit(1);

    if (instance) {
      await app.db.insert(activityLogs).values({
        instanceId,
        userId: instance.userId,
        action: 'backup.failed',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      });
    }

    throw error;
  }
}
