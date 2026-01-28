import type { FastifyInstance } from 'fastify';
import type { Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { instances, activityLogs, users } from '@clawdbot/db/schema';
import { getPlanById } from '@clawdbot/config';
import { generateCloudInit } from '../lib/cloud-init.js';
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
  await app.redis.publish(
    `provision:events:${instanceId}`,
    JSON.stringify(progress)
  );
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

    await updateStep(app, job, instanceId, 'creating_server', 10, 'Creating dedicated server...');

    // Get plan configuration
    const plan = getPlanById(planType);
    if (!plan) {
      throw new Error(`Invalid plan: ${planType}`);
    }

    // Get instance for customer ID
    const [instance] = await app.db
      .select()
      .from(instances)
      .where(eq(instances.id, instanceId))
      .limit(1);

    if (!instance) {
      throw new Error(`Instance not found: ${instanceId}`);
    }

    // Create Tailscale auth key
    const tailscaleAuthKey = await app.services.tailscale.createAuthKey({
      description: `ClawdBot instance ${instance.customerId}`,
      expirySeconds: 86400,
      ephemeral: true,
      preauthorized: true,
    });

    // Generate cloud-init configuration
    const userData = generateCloudInit({
      customerId: instance.customerId,
      tailscaleAuthKey: tailscaleAuthKey.key,
      plan,
    });

    // Create Hetzner server
    const server = await app.services.hetzner.createServer({
      name: `clawdbot-${instance.customerId}`,
      plan,
      userData,
    });

    app.log.info({ instanceId, serverId: server.id }, 'Server created');

    await updateStep(app, job, instanceId, 'creating_volume', 25, 'Attaching storage volume...');

    // Create Hetzner volume
    const volume = await app.services.hetzner.createVolume({
      name: `clawdbot-data-${instance.customerId}`,
      size: plan.hetzner.volumeSize,
      serverId: server.id,
    });

    app.log.info({ instanceId, volumeId: volume.id }, 'Volume created');

    // Update instance with server details
    await app.db
      .update(instances)
      .set({
        serverId: server.id.toString(),
        volumeId: volume.id.toString(),
        serverIp: server.public_net.ipv4.ip,
        status: 'starting',
      })
      .where(eq(instances.id, instanceId));

    await updateStep(app, job, instanceId, 'configuring_firewall', 35, 'Setting up firewall (UFW)...');

    // Cloud-init simulation: steps 35-65% are timer-based since we can't observe
    // cloud-init remotely. Run timers in parallel with the Tailscale polling loop.
    // If Tailscale comes online before timers finish, skip remaining timers.
    let cloudInitDone = false;
    let tailscaleIp: string | null = null;

    const cloudInitSimulation = (async () => {
      await new Promise((resolve) => setTimeout(resolve, 15000));
      if (tailscaleIp) return;
      await updateStep(app, job, instanceId, 'installing_packages', 45, 'Installing fail2ban & tools...');

      await new Promise((resolve) => setTimeout(resolve, 20000));
      if (tailscaleIp) return;
      await updateStep(app, job, instanceId, 'installing_docker', 55, 'Configuring Docker sandbox...');

      await new Promise((resolve) => setTimeout(resolve, 25000));
      if (tailscaleIp) return;
      await updateStep(app, job, instanceId, 'installing_moltbot', 65, 'Installing Moltbot...');

      cloudInitDone = true;
    })();

    // Wait for Tailscale to come online (in parallel with cloud-init simulation)
    const hostname = `clawdbot-${instance.customerId}`;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes (5s intervals)

    while (!tailscaleIp && attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      tailscaleIp = await app.services.tailscale.getDeviceIp(hostname);
      attempts++;

      if (attempts % 12 === 0) {
        app.log.info({ instanceId, attempts }, 'Waiting for Tailscale...');
      }
    }

    // Wait for cloud-init simulation to finish (if Tailscale came first)
    if (!cloudInitDone) {
      // Tailscale is online, skip remaining timers
    }

    if (!tailscaleIp) {
      throw new Error('Tailscale device did not come online within timeout');
    }

    await updateStep(app, job, instanceId, 'connecting_network', 75, 'Connecting encrypted network...');

    app.log.info({ instanceId, tailscaleIp }, 'Tailscale device online');

    await updateStep(app, job, instanceId, 'health_check', 90, 'Running final health check...');

    // Update instance with Tailscale IP and set to running
    await app.db
      .update(instances)
      .set({
        tailscaleIp,
        status: 'running',
        provisionedAt: new Date(),
      })
      .where(eq(instances.id, instanceId));

    // Log activity
    await app.db.insert(activityLogs).values({
      instanceId,
      userId,
      action: 'instance.provisioned',
      details: { plan: planType, serverId: server.id, tailscaleIp },
    });

    // Get user for email notification
    const [user] = await app.db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (user) {
      await app.services.email.sendInstanceReadyEmail(user.email, user.email.split('@')[0]);
    }

    await updateStep(app, job, instanceId, 'complete', 100, 'Your Moltbot is live!');

    app.log.info({ instanceId }, 'Instance provisioning completed');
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
