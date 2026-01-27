import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';
import { instances, activityLogs } from '@clawdbot/db/schema';
import { NotFoundError, BadRequestError } from '../lib/errors.js';
import { getProvisionQueue } from '../jobs/index.js';

const createInstanceSchema = z.object({
  plan: z.enum(['starter', 'pro', 'enterprise']),
});

export const instanceRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication
  fastify.addHook('preHandler', fastify.authenticate);

  // List user's instances
  fastify.get('/', async (request) => {
    const userInstances = await fastify.db
      .select()
      .from(instances)
      .where(eq(instances.userId, request.user!.id))
      .orderBy(instances.createdAt);

    return {
      success: true,
      data: userInstances,
    };
  });

  // Get instance by ID
  fastify.get<{ Params: { id: string } }>('/:id', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    return {
      success: true,
      data: instance,
    };
  });

  // Create instance (queue provisioning)
  fastify.post<{ Body: z.infer<typeof createInstanceSchema> }>('/', async (request, reply) => {
    const body = createInstanceSchema.parse(request.body);

    // Generate customer ID
    const customerId = `cust_${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`;

    // Create instance record
    const [instance] = await fastify.db
      .insert(instances)
      .values({
        userId: request.user!.id,
        customerId,
        plan: body.plan,
        status: 'pending',
      })
      .returning();

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId: request.user!.id,
      action: 'instance.created',
      details: { plan: body.plan },
    });

    // Queue provisioning job
    const queue = getProvisionQueue();
    await queue.add('provision', {
      instanceId: instance.id,
      userId: request.user!.id,
      plan: body.plan,
    });

    reply.status(201);
    return {
      success: true,
      data: instance,
    };
  });

  // Delete instance
  fastify.delete<{ Params: { id: string } }>('/:id', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    // Update status to deprovisioning
    await fastify.db
      .update(instances)
      .set({ status: 'deprovisioning' })
      .where(eq(instances.id, instance.id));

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId: request.user!.id,
      action: 'instance.deleted',
    });

    // Queue deprovisioning job
    const queue = getProvisionQueue();
    await queue.add('deprovision', {
      instanceId: instance.id,
      serverId: instance.serverId,
      volumeId: instance.volumeId,
    });

    return {
      success: true,
      data: { message: 'Instance deletion initiated' },
    };
  });

  // Start instance
  fastify.post<{ Params: { id: string } }>('/:id/start', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    if (instance.status !== 'stopped') {
      throw new BadRequestError('Instance is not stopped');
    }

    if (!instance.serverId) {
      throw new BadRequestError('Instance not provisioned');
    }

    // Power on server
    await fastify.services.hetzner.powerOnServer(parseInt(instance.serverId));

    // Update status
    await fastify.db
      .update(instances)
      .set({ status: 'starting' })
      .where(eq(instances.id, instance.id));

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId: request.user!.id,
      action: 'instance.started',
    });

    return {
      success: true,
      data: { message: 'Instance starting' },
    };
  });

  // Stop instance
  fastify.post<{ Params: { id: string } }>('/:id/stop', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    if (instance.status !== 'running') {
      throw new BadRequestError('Instance is not running');
    }

    if (!instance.serverId) {
      throw new BadRequestError('Instance not provisioned');
    }

    // Close terminal connections
    fastify.services.terminal.closeAllConnectionsForInstance(instance.id);

    // Power off server
    await fastify.services.hetzner.powerOffServer(parseInt(instance.serverId));

    // Update status
    await fastify.db
      .update(instances)
      .set({ status: 'stopping' })
      .where(eq(instances.id, instance.id));

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId: request.user!.id,
      action: 'instance.stopped',
    });

    return {
      success: true,
      data: { message: 'Instance stopping' },
    };
  });

  // Restart instance
  fastify.post<{ Params: { id: string } }>('/:id/restart', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    if (instance.status !== 'running') {
      throw new BadRequestError('Instance is not running');
    }

    if (!instance.serverId) {
      throw new BadRequestError('Instance not provisioned');
    }

    // Close terminal connections
    fastify.services.terminal.closeAllConnectionsForInstance(instance.id);

    // Reboot server
    await fastify.services.hetzner.rebootServer(parseInt(instance.serverId));

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId: request.user!.id,
      action: 'instance.restarted',
    });

    return {
      success: true,
      data: { message: 'Instance restarting' },
    };
  });

  // Get instance metrics
  fastify.get<{ Params: { id: string } }>('/:id/metrics', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    if (!instance.serverId || instance.status !== 'running') {
      return {
        success: true,
        data: null,
      };
    }

    try {
      const [cpuMetrics, diskMetrics] = await Promise.all([
        fastify.services.hetzner.getServerMetrics(parseInt(instance.serverId), 'cpu'),
        fastify.services.hetzner.getServerMetrics(parseInt(instance.serverId), 'disk'),
      ]);

      return {
        success: true,
        data: {
          cpu: cpuMetrics,
          disk: diskMetrics,
        },
      };
    } catch {
      return {
        success: true,
        data: null,
      };
    }
  });

  // Get instance activity logs
  fastify.get<{ Params: { id: string } }>('/:id/activity', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    const logs = await fastify.db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.instanceId, instance.id))
      .orderBy(activityLogs.createdAt)
      .limit(50);

    return {
      success: true,
      data: logs,
    };
  });
};
