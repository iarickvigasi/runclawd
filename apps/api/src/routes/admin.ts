import { FastifyPluginAsync } from 'fastify';
import { eq } from 'drizzle-orm';
import { plans } from '@clawdbot/config';
import { instances, users, activityLogs } from '@clawdbot/db/schema';
import type { PlanType, ProvisioningProgress } from '@clawdbot/types';
import { generateCloudInit } from '../lib/cloud-init.js';
import { generateSshKeyPair } from '../lib/ssh-keys.js';
import { getProvisionQueue } from '../jobs/index.js';

const ADMIN_TEST_USER = {
  clerkId: 'admin_test',
  email: 'admin@test.local',
};

export const adminRoutes: FastifyPluginAsync = async (fastify) => {
  const { hetzner } = fastify.services;

  // ============================
  // Instance Management (new)
  // ============================

  // Get or create the admin test user
  async function getOrCreateTestUser(): Promise<string> {
    const [existing] = await fastify.db
      .select()
      .from(users)
      .where(eq(users.clerkId, ADMIN_TEST_USER.clerkId))
      .limit(1);

    if (existing) return existing.id;

    const [created] = await fastify.db.insert(users).values(ADMIN_TEST_USER).returning();

    return created.id;
  }

  // Create instance (full provision flow, no auth)
  fastify.post<{ Body: { plan?: string } }>('/instances', async (request, reply) => {
    const planId = (request.body?.plan || 'starter') as PlanType;
    const plan = plans[planId as keyof typeof plans];
    if (!plan) {
      reply.status(400);
      return { success: false, error: `Unknown plan: ${planId}` };
    }

    const userId = await getOrCreateTestUser();
    const customerId = `admin-${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`;

    // Create instance record
    const [instance] = await fastify.db
      .insert(instances)
      .values({
        userId,
        customerId,
        plan: planId,
        status: 'pending',
      })
      .returning();

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId,
      action: 'instance.created',
      details: { plan: planId, admin: true },
    });

    // Queue provisioning job
    const queue = getProvisionQueue();
    await queue.add('provision', {
      instanceId: instance.id,
      userId,
      plan: planId,
    });

    reply.status(201);
    return {
      success: true,
      data: { instanceId: instance.id, customerId },
    };
  });

  // List all instances (no user filter)
  fastify.get('/instances', async () => {
    const allInstances = await fastify.db.select().from(instances).orderBy(instances.createdAt);

    return { success: true, data: allInstances };
  });

  // Get single instance
  fastify.get<{ Params: { id: string } }>('/instances/:id', async (request, reply) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(eq(instances.id, request.params.id))
      .limit(1);

    if (!instance) {
      reply.status(404);
      return { success: false, error: 'Instance not found' };
    }

    return { success: true, data: instance };
  });

  // Provision progress (polling)
  fastify.get<{ Params: { id: string } }>(
    '/instances/:id/provision-status',
    async (request, reply) => {
      const [instance] = await fastify.db
        .select()
        .from(instances)
        .where(eq(instances.id, request.params.id))
        .limit(1);

      if (!instance) {
        reply.status(404);
        return { success: false, error: 'Instance not found' };
      }

      // Read from Redis hash
      const key = `provision:progress:${instance.id}`;
      const currentState = await fastify.redis.hgetall(key);

      if (currentState && currentState.step) {
        const progress: ProvisioningProgress = {
          instanceId: instance.id,
          step: currentState.step as ProvisioningProgress['step'],
          percent: parseInt(currentState.percent || '0'),
          message: currentState.message || '',
          updatedAt: currentState.updatedAt || new Date().toISOString(),
          ...(currentState.error && { error: currentState.error }),
        };
        return { success: true, data: progress };
      }

      // Fallback to instance status
      return {
        success: true,
        data: {
          instanceId: instance.id,
          step:
            instance.status === 'running'
              ? 'complete'
              : instance.status === 'error'
                ? 'error'
                : 'queued',
          percent: instance.status === 'running' ? 100 : instance.status === 'error' ? -1 : 0,
          message:
            instance.status === 'running'
              ? 'Your instance is live!'
              : instance.status === 'error'
                ? instance.errorMessage || 'Unknown error'
                : 'Waiting to start...',
          updatedAt: instance.updatedAt.toISOString(),
          ...(instance.errorMessage && { error: instance.errorMessage }),
        } as ProvisioningProgress,
      };
    }
  );

  // Start instance
  fastify.post<{ Params: { id: string } }>('/instances/:id/start', async (request, reply) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(eq(instances.id, request.params.id))
      .limit(1);

    if (!instance) {
      reply.status(404);
      return { success: false, error: 'Instance not found' };
    }
    if (!instance.serverId) {
      reply.status(400);
      return { success: false, error: 'Instance not provisioned' };
    }

    await hetzner.powerOnServer(parseInt(instance.serverId));
    await fastify.db
      .update(instances)
      .set({ status: 'starting' })
      .where(eq(instances.id, instance.id));

    return { success: true, data: { message: 'Instance starting' } };
  });

  // Stop instance
  fastify.post<{ Params: { id: string } }>('/instances/:id/stop', async (request, reply) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(eq(instances.id, request.params.id))
      .limit(1);

    if (!instance) {
      reply.status(404);
      return { success: false, error: 'Instance not found' };
    }
    if (!instance.serverId) {
      reply.status(400);
      return { success: false, error: 'Instance not provisioned' };
    }

    fastify.services.terminal.closeAllConnectionsForInstance(instance.id);
    await hetzner.powerOffServer(parseInt(instance.serverId));
    await fastify.db
      .update(instances)
      .set({ status: 'stopping' })
      .where(eq(instances.id, instance.id));

    return { success: true, data: { message: 'Instance stopping' } };
  });

  // Reboot instance
  fastify.post<{ Params: { id: string } }>('/instances/:id/reboot', async (request, reply) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(eq(instances.id, request.params.id))
      .limit(1);

    if (!instance) {
      reply.status(404);
      return { success: false, error: 'Instance not found' };
    }
    if (!instance.serverId) {
      reply.status(400);
      return { success: false, error: 'Instance not provisioned' };
    }

    fastify.services.terminal.closeAllConnectionsForInstance(instance.id);
    await hetzner.rebootServer(parseInt(instance.serverId));

    return { success: true, data: { message: 'Instance rebooting' } };
  });

  // Delete instance (full teardown)
  fastify.delete<{ Params: { id: string } }>('/instances/:id', async (request, reply) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(eq(instances.id, request.params.id))
      .limit(1);

    if (!instance) {
      reply.status(404);
      return { success: false, error: 'Instance not found' };
    }

    await fastify.db
      .update(instances)
      .set({ status: 'deprovisioning' })
      .where(eq(instances.id, instance.id));

    const queue = getProvisionQueue();
    await queue.add('deprovision', {
      instanceId: instance.id,
      serverId: instance.serverId,
      volumeId: instance.volumeId,
    });

    return { success: true, data: { message: 'Instance deletion initiated' } };
  });

  // WebSocket terminal (no auth)
  fastify.get<{ Params: { id: string } }>(
    '/terminal/:id',
    { websocket: true },
    async (socket, request) => {
      const instanceId = request.params.id;

      const [instance] = await fastify.db
        .select()
        .from(instances)
        .where(eq(instances.id, instanceId))
        .limit(1);

      if (!instance) {
        socket.send(JSON.stringify({ type: 'error', message: 'Instance not found' }));
        socket.close();
        return;
      }

      if (instance.status !== 'running') {
        socket.send(JSON.stringify({ type: 'error', message: 'Instance is not running' }));
        socket.close();
        return;
      }

      if (!instance.serverIp || !instance.sshPrivateKey) {
        socket.send(JSON.stringify({ type: 'error', message: 'Instance not accessible' }));
        socket.close();
        return;
      }

      // Use a fixed admin userId for the terminal connection key
      const adminUserId = 'admin_terminal';

      try {
        await fastify.services.terminal.createConnection(
          instance.id,
          adminUserId,
          instance.serverIp,
          instance.sshPrivateKey,
          socket
        );
      } catch (error) {
        fastify.log.error(error, 'Admin: Failed to create terminal connection');
        socket.send(JSON.stringify({ type: 'error', message: 'Failed to connect to instance' }));
        socket.close();
      }
    }
  );

  // ============================
  // Hetzner Raw Routes (existing)
  // ============================

  fastify.get('/hetzner/servers', async () => {
    try {
      const servers = await hetzner.listServers();
      return { success: true, data: servers };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.get<{ Params: { id: string } }>('/hetzner/servers/:id', async (request) => {
    try {
      const server = await hetzner.getServer(Number(request.params.id));
      return { success: true, data: server };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.post<{
    Body: {
      name: string;
      plan?: string;
      location?: string;
      customerId: string;
    };
  }>('/hetzner/servers', async (request) => {
    try {
      const { name, plan: planId = 'starter', location, customerId } = request.body;
      const plan = plans[planId as keyof typeof plans];
      if (!plan) {
        return { success: false, error: `Unknown plan: ${planId}` };
      }
      // Auto-generate SSH key pair for admin-created servers
      const { publicKey: sshPublicKey } = generateSshKeyPair();
      const userData = generateCloudInit({ customerId, sshPublicKey, plan });
      const server = await hetzner.createServer({
        name,
        plan,
        location,
        userData,
      });
      return { success: true, data: server };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.delete<{ Params: { id: string } }>('/hetzner/servers/:id', async (request) => {
    try {
      await hetzner.deleteServer(Number(request.params.id));
      return { success: true, data: { deleted: Number(request.params.id) } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.post<{ Params: { id: string } }>('/hetzner/servers/:id/poweron', async (request) => {
    try {
      await hetzner.powerOnServer(Number(request.params.id));
      return { success: true, data: { action: 'poweron', serverId: Number(request.params.id) } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.post<{ Params: { id: string } }>('/hetzner/servers/:id/poweroff', async (request) => {
    try {
      await hetzner.powerOffServer(Number(request.params.id));
      return { success: true, data: { action: 'poweroff', serverId: Number(request.params.id) } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.post<{ Params: { id: string } }>('/hetzner/servers/:id/reboot', async (request) => {
    try {
      await hetzner.rebootServer(Number(request.params.id));
      return { success: true, data: { action: 'reboot', serverId: Number(request.params.id) } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.get<{
    Params: { id: string };
    Querystring: { type?: string };
  }>('/hetzner/servers/:id/metrics', async (request) => {
    try {
      const type = (request.query.type || 'cpu') as 'cpu' | 'disk' | 'network';
      const metrics = await hetzner.getServerMetrics(Number(request.params.id), type);
      return { success: true, data: metrics };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // --- Volumes ---

  fastify.get('/hetzner/volumes', async () => {
    try {
      const volumes = await hetzner.listVolumes();
      return { success: true, data: volumes };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.get<{ Params: { id: string } }>('/hetzner/volumes/:id', async (request) => {
    try {
      const volume = await hetzner.getVolume(Number(request.params.id));
      return { success: true, data: volume };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.post<{
    Body: { name: string; size: number; serverId: number };
  }>('/hetzner/volumes', async (request) => {
    try {
      const { name, size, serverId } = request.body;
      const volume = await hetzner.createVolume({ name, size, serverId });
      return { success: true, data: volume };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.delete<{ Params: { id: string } }>('/hetzner/volumes/:id', async (request) => {
    try {
      await hetzner.deleteVolume(Number(request.params.id));
      return { success: true, data: { deleted: Number(request.params.id) } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  fastify.post<{ Params: { id: string } }>('/hetzner/volumes/:id/detach', async (request) => {
    try {
      await hetzner.detachVolume(Number(request.params.id));
      return { success: true, data: { action: 'detach', volumeId: Number(request.params.id) } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });
};
