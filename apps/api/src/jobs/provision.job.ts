import type { FastifyInstance } from 'fastify';
import type { Job } from 'bullmq';
import { Client } from 'ssh2';
import { eq } from 'drizzle-orm';
import { instances, activityLogs, users } from '@clawdbot/db/schema';
import { getPlanById } from '@clawdbot/config';
import { generateCloudInit } from '../lib/cloud-init.js';
import { generateSshKeyPair, encryptPrivateKey } from '../lib/ssh-keys.js';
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

    // Generate per-instance SSH key pair
    const { publicKey: sshPublicKey, privateKey: sshPrivateKey } = generateSshKeyPair();
    const encryptedPrivateKey = encryptPrivateKey(sshPrivateKey, process.env.SSH_ENCRYPTION_KEY!);

    // Store encrypted private key in DB
    await app.db
      .update(instances)
      .set({ sshPrivateKey: encryptedPrivateKey })
      .where(eq(instances.id, instanceId));

    // Generate cloud-init configuration with SSH public key
    const userData = generateCloudInit({
      customerId: instance.customerId,
      sshPublicKey,
      plan,
    });

    // Upload SSH key to Hetzner so it injects the key at image level
    // and disables password auth (avoids expired password issues)
    const shortId = instanceId.split('-')[0];
    // Sanitize names for Hetzner RFC 1123: only a-z, 0-9, hyphens allowed
    const safeCustId = instance.customerId.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
    const hetznerSshKeyId = await app.services.hetzner.createSshKey(
      `openclaw-${shortId}`,
      sshPublicKey
    );

    // Create Hetzner server with the SSH key
    let server;
    try {
      server = await app.services.hetzner.createServer({
        name: `openclaw-${safeCustId}-${shortId}`,
        plan,
        userData,
        sshKeyIds: [hetznerSshKeyId],
      });
    } finally {
      // Clean up the temporary Hetzner SSH key (cloud-init also injects it)
      await app.services.hetzner.deleteSshKey(hetznerSshKeyId).catch(() => {});
    }

    app.log.info({ instanceId, serverId: server.id }, 'Server created');

    await updateStep(app, job, instanceId, 'creating_volume', 25, 'Attaching storage volume...');

    // Create Hetzner volume
    const volume = await app.services.hetzner.createVolume({
      name: `openclaw-data-${safeCustId}`,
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

    await updateStep(
      app,
      job,
      instanceId,
      'configuring_firewall',
      35,
      'Setting up firewall (UFW)...'
    );

    // Cloud-init simulation: steps 35-65% are timer-based since we can't observe
    // cloud-init remotely. Run timers in parallel with the SSH readiness check.
    let cloudInitDone = false;
    let sshReady = false;

    const _cloudInitSimulation = (async () => {
      await new Promise((resolve) => setTimeout(resolve, 15000));
      if (sshReady) return;
      await updateStep(
        app,
        job,
        instanceId,
        'installing_packages',
        45,
        'Installing fail2ban & tools...'
      );

      await new Promise((resolve) => setTimeout(resolve, 20000));
      if (sshReady) return;
      await updateStep(
        app,
        job,
        instanceId,
        'installing_docker',
        55,
        'Configuring Docker sandbox...'
      );

      await new Promise((resolve) => setTimeout(resolve, 25000));
      if (sshReady) return;
      await updateStep(app, job, instanceId, 'installing_moltbot', 65, 'Installing OpenClaw...');

      cloudInitDone = true;
    })();

    // Wait for SSH to become reachable (in parallel with cloud-init simulation)
    const serverIp = server.public_net.ipv4.ip;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes (5s intervals)

    while (!sshReady && attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      try {
        await new Promise<void>((resolve, reject) => {
          const client = new Client();
          client.on('ready', () => {
            client.end();
            resolve();
          });
          client.on('error', reject);
          client.connect({
            host: serverIp,
            port: 22,
            username: 'root',
            privateKey: sshPrivateKey,
            readyTimeout: 5000,
          });
        });
        sshReady = true;
      } catch {
        attempts++;
      }

      if (attempts % 12 === 0 && attempts > 0) {
        app.log.info({ instanceId, attempts }, 'Waiting for SSH...');
      }
    }

    // Wait for cloud-init simulation to finish (if SSH came first)
    if (!cloudInitDone) {
      // SSH is ready, skip remaining timers
    }

    if (!sshReady) {
      throw new Error('SSH did not become reachable within timeout');
    }

    await updateStep(
      app,
      job,
      instanceId,
      'connecting_network',
      75,
      'Waiting for system setup to complete...'
    );

    app.log.info({ instanceId, serverIp }, 'SSH reachable, waiting for cloud-init to complete');

    // Wait for cloud-init to finish (installs packages, fixes SSH, etc.)
    await new Promise<void>((resolve, reject) => {
      const cloudInitTimeout = setTimeout(
        () => {
          ciClient.end();
          reject(new Error('Cloud-init did not complete within 10 minutes'));
        },
        10 * 60 * 1000
      );

      const ciClient = new Client();
      ciClient.on('ready', () => {
        ciClient.exec('cloud-init status --wait', (err, stream) => {
          if (err) {
            clearTimeout(cloudInitTimeout);
            ciClient.end();
            reject(err);
            return;
          }
          let output = '';
          stream.on('data', (data: Buffer) => {
            output += data.toString();
          });
          stream.stderr.on('data', (data: Buffer) => {
            output += data.toString();
          });
          stream.on('close', (code: number) => {
            clearTimeout(cloudInitTimeout);
            ciClient.end();
            app.log.info(
              { instanceId, output: output.trim(), exitCode: code },
              'cloud-init finished'
            );
            if (code === 0 || output.includes('done')) {
              resolve();
            } else {
              reject(new Error(`cloud-init failed (exit ${code}): ${output.trim()}`));
            }
          });
        });
      });
      ciClient.on('error', (err) => {
        clearTimeout(cloudInitTimeout);
        reject(err);
      });
      ciClient.connect({
        host: serverIp,
        port: 22,
        username: 'root',
        privateKey: sshPrivateKey,
        readyTimeout: 10000,
      });
    });

    await updateStep(app, job, instanceId, 'health_check', 90, 'Running final health check...');

    // Update instance status to running
    await app.db
      .update(instances)
      .set({
        status: 'running',
        provisionedAt: new Date(),
      })
      .where(eq(instances.id, instanceId));

    // Log activity
    await app.db.insert(activityLogs).values({
      instanceId,
      userId,
      action: 'instance.provisioned',
      details: { plan: planType, serverId: server.id, serverIp },
    });

    // Get user for email notification
    const [user] = await app.db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (user) {
      await app.services.email.sendInstanceReadyEmail(user.email, user.email.split('@')[0]);
    }

    await updateStep(app, job, instanceId, 'complete', 100, 'Your OpenClaw bot is live!');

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
