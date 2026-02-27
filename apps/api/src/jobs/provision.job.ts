import type { FastifyInstance } from 'fastify';
import type { Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { instances, activityLogs, users } from '@clawdbot/db/schema';
import { getPlanById } from '@clawdbot/config';
import { encryptPrivateKey } from '../lib/ssh-keys.js';
import type { PlanType, ProvisioningStep, ProvisioningProgress } from '@clawdbot/types';

export interface ProvisionJobData {
  instanceId: string;
  userId: string;
  plan: PlanType;
}

async function updateStep(
  app: FastifyInstance,
  job: Job,
  instanceId: string,
  step: ProvisioningStep,
  percent: number,
  message: string,
  error?: string
): Promise<void> {
  const progress: ProvisioningProgress = {
    instanceId,
    step,
    percent,
    message,
    updatedAt: new Date().toISOString(),
    ...(error && { error }),
  };

  // Update BullMQ job progress
  await job.updateProgress(progress);

  // Write to Redis hash (TTL 1 hour)
  const key = `provision:progress:${instanceId}`;
  await app.redis.hset(key, {
    step: progress.step,
    percent: progress.percent.toString(),
    message: progress.message,
    updatedAt: progress.updatedAt,
    instanceId: progress.instanceId,
    ...(error && { error }),
  });
  await app.redis.expire(key, 3600);

  // Publish to Redis channel for SSE subscribers
  await app.redis.publish(`provision:events:${instanceId}`, JSON.stringify(progress));
}

/**
 * Map Go provisioner step names to SSE provisioning steps.
 */
function mapGoStep(goStep: string): ProvisioningStep {
  const mapping: Record<string, ProvisioningStep> = {
    creating_ssh_key: 'creating_server',
    creating_resources: 'creating_volume',
    waiting_cloud_init: 'installing_packages',
    configuring_openclaw: 'configuring_openclaw',
    verifying_health: 'health_check',
    complete: 'complete',
  };
  return mapping[goStep] || 'queued';
}

export async function provisionWorker(
  data: ProvisionJobData,
  app: FastifyInstance,
  job: Job
): Promise<void> {
  const { instanceId, userId, plan: planType } = data;

  app.log.info({ instanceId, plan: planType }, 'Starting instance provisioning');

  try {
    // Update status to provisioning
    await app.db
      .update(instances)
      .set({ status: 'provisioning' })
      .where(eq(instances.id, instanceId));

    await updateStep(app, job, instanceId, 'creating_server', 5, 'Creating dedicated server...');

    // Get plan configuration
    const plan = getPlanById(planType);
    if (!plan) {
      throw new Error(`Invalid plan: ${planType}`);
    }

    // Delegate provisioning to Go provisioner service
    await app.services.provisioner.provision({
      instanceId,
      serverType: plan.hetzner.serverType,
      region: 'hel1',
      volumeSize: plan.hetzner.volumeSize,
      userData: '',
    });

    // Poll Go provisioner for status updates
    const maxPollTime = 15 * 60 * 1000; // 15 minutes
    const pollInterval = 3000; // 3 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxPollTime) {
      await new Promise((resolve) => setTimeout(resolve, pollInterval));

      const status = await app.services.provisioner.getStatus(instanceId);

      // Map Go step to SSE step and update progress
      const sseStep = mapGoStep(status.step);
      await updateStep(app, job, instanceId, sseStep, status.percent, status.message);

      // Conditionally update DB with resource IDs as they arrive
      const dbUpdates: Record<string, unknown> = {};
      if (status.server_id) dbUpdates.serverId = status.server_id;
      if (status.volume_id) dbUpdates.volumeId = status.volume_id;
      if (status.public_ip) dbUpdates.serverIp = status.public_ip;

      if (Object.keys(dbUpdates).length > 0) {
        await app.db.update(instances).set(dbUpdates).where(eq(instances.id, instanceId));
      }

      // Handle completion
      if (status.status === 'done') {
        // Encrypt token and SSH private key for DB storage
        const encryptionKey = process.env.SSH_ENCRYPTION_KEY!;
        const encryptedToken = status.token ? encryptPrivateKey(status.token, encryptionKey) : null;
        const encryptedSshKey = status.ssh_private_key
          ? encryptPrivateKey(status.ssh_private_key, encryptionKey)
          : null;

        // Update instance to running with all provisioned data
        await app.db
          .update(instances)
          .set({
            status: 'running',
            provisionedAt: new Date(),
            ...(encryptedSshKey && { sshPrivateKey: encryptedSshKey }),
            ...(encryptedToken && { openclawToken: encryptedToken }),
            ...(status.dashboard_url && { dashboardUrl: status.dashboard_url }),
          })
          .where(eq(instances.id, instanceId));

        // Log activity
        await app.db.insert(activityLogs).values({
          instanceId,
          userId,
          action: 'instance.provisioned',
          details: {
            plan: planType,
            serverId: status.server_id,
            serverIp: status.public_ip,
          },
        });

        // Get user for email notification
        const [user] = await app.db.select().from(users).where(eq(users.id, userId)).limit(1);

        if (user) {
          await app.services.email.sendInstanceReadyEmail(
            user.email,
            user.email.split('@')[0],
            status.dashboard_url
          );
        }

        await updateStep(app, job, instanceId, 'complete', 100, 'Your OpenClaw bot is live!');

        app.log.info({ instanceId }, 'Instance provisioning completed');
        return;
      }

      // Handle error from Go provisioner
      if (status.status === 'error') {
        throw new Error(status.error || 'Provisioning failed');
      }
    }

    // Poll loop exhausted
    throw new Error('Provisioning timed out after 15 minutes');
  } catch (error) {
    app.log.error({ instanceId, error }, 'Instance provisioning failed');

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    await updateStep(app, job, instanceId, 'error', -1, errorMessage, errorMessage);

    // Update instance status to error
    await app.db
      .update(instances)
      .set({
        status: 'error',
        errorMessage,
      })
      .where(eq(instances.id, instanceId));

    // Log activity
    await app.db.insert(activityLogs).values({
      instanceId,
      userId,
      action: 'instance.error',
      details: { error: errorMessage },
    });

    // Get user for error email
    const [user] = await app.db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (user) {
      await app.services.email.sendInstanceErrorEmail(
        user.email,
        user.email.split('@')[0],
        errorMessage
      );
    }

    throw error;
  }
}
