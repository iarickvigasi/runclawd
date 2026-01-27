import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { instances, activityLogs, users } from '@clawdbot/db/schema';
import { getPlanById } from '@clawdbot/config';
import { generateCloudInit } from '../lib/cloud-init.js';
import type { PlanType } from '@clawdbot/types';

export interface ProvisionJobData {
  instanceId: string;
  userId: string;
  plan: PlanType;
}

export async function provisionWorker(
  data: ProvisionJobData,
  app: FastifyInstance
): Promise<void> {
  const { instanceId, userId, plan: planType } = data;

  app.log.info({ instanceId, plan: planType }, 'Starting instance provisioning');

  try {
    // Update status to provisioning
    await app.db
      .update(instances)
      .set({ status: 'provisioning' })
      .where(eq(instances.id, instanceId));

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

    // Wait for Tailscale to come online
    const hostname = `clawdbot-${instance.customerId}`;
    let tailscaleIp: string | null = null;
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

    if (!tailscaleIp) {
      throw new Error('Tailscale device did not come online within timeout');
    }

    app.log.info({ instanceId, tailscaleIp }, 'Tailscale device online');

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

    app.log.info({ instanceId }, 'Instance provisioning completed');
  } catch (error) {
    app.log.error({ instanceId, error }, 'Instance provisioning failed');

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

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
