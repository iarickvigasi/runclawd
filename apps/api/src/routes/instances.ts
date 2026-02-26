import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';
import { instances, activityLogs } from '@clawdbot/db/schema';
import { NotFoundError, BadRequestError } from '../lib/errors.js';
import { getProvisionQueue, getMonitorQueue } from '../jobs/index.js';
import type { ProvisioningProgress } from '@clawdbot/types';

const createInstanceSchema = z.object({
  plan: z.enum(['starter', 'pro', 'enterprise']),
});

/**
 * Strip sensitive fields from instance data before API response.
 * Never expose encrypted openclawToken or sshPrivateKey.
 * Only include dashboardUrl when instance is running.
 */
function formatInstance(instance: Record<string, unknown>) {
  const { openclawToken: _token, sshPrivateKey: _key, ...safe } = instance;
  return {
    ...safe,
    dashboardUrl: instance.status === 'running' ? instance.dashboardUrl : null,
  };
}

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
      data: userInstances.map(formatInstance),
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
      data: formatInstance(instance),
    };
  });

  // Create instance (queue provisioning)
  fastify.post<{ Body: z.infer<typeof createInstanceSchema> }>('/', async (request, reply) => {
    const body = createInstanceSchema.parse(request.body);

    // Generate customer ID
    const customerId = `cust-${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`;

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
      data: formatInstance(instance),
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

  // Retry failed instance provisioning
  fastify.post<{ Params: { id: string } }>('/:id/retry', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    if (instance.status !== 'error') {
      throw new BadRequestError('Only errored instances can be retried');
    }

    // Clean up orphaned resources before retrying: try Go provisioner first, fall back to Hetzner
    try {
      await fastify.services.provisioner.deprovision(instance.id);
      fastify.log.info(
        { instanceId: instance.id },
        'Cleaned up orphaned resources via Go provisioner'
      );
    } catch {
      // Fall back to direct HetznerService cleanup for legacy instances
      if (instance.serverId) {
        try {
          await fastify.services.hetzner.deleteServer(parseInt(instance.serverId));
          fastify.log.info(
            { instanceId: instance.id, serverId: instance.serverId },
            'Cleaned up orphaned server (fallback)'
          );
        } catch (error) {
          fastify.log.warn(
            { instanceId: instance.id, serverId: instance.serverId, error },
            'Failed to clean up orphaned server'
          );
        }
      }
      if (instance.volumeId) {
        try {
          await fastify.services.hetzner.detachVolume(parseInt(instance.volumeId));
          await new Promise((resolve) => setTimeout(resolve, 5000));
          await fastify.services.hetzner.deleteVolume(parseInt(instance.volumeId));
          fastify.log.info(
            { instanceId: instance.id, volumeId: instance.volumeId },
            'Cleaned up orphaned volume (fallback)'
          );
        } catch (error) {
          fastify.log.warn(
            { instanceId: instance.id, volumeId: instance.volumeId, error },
            'Failed to clean up orphaned volume'
          );
        }
      }
    }

    // Reset instance state for re-provisioning
    await fastify.db
      .update(instances)
      .set({
        status: 'pending',
        errorMessage: null,
        serverId: null,
        volumeId: null,
        serverIp: null,
        sshPrivateKey: null,
        openclawToken: null,
        dashboardUrl: null,
        provisionedAt: null,
      })
      .where(eq(instances.id, instance.id));

    // Log activity
    await fastify.db.insert(activityLogs).values({
      instanceId: instance.id,
      userId: request.user!.id,
      action: 'instance.created',
      details: { retry: true },
    });

    // Queue provisioning job
    const queue = getProvisionQueue();
    await queue.add('provision', {
      instanceId: instance.id,
      userId: request.user!.id,
      plan: instance.plan,
    });

    return {
      success: true,
      data: { message: 'Provisioning retry initiated' },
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

    // Trigger monitor check after a short delay to pick up the transition
    const monitorQueue = getMonitorQueue();
    await monitorQueue.add('health-check-start', {}, { delay: 10000 });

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

    // Trigger monitor check after a short delay to pick up the transition
    const monitorQueue = getMonitorQueue();
    await monitorQueue.add('health-check-stop', {}, { delay: 10000 });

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

    // Trigger monitor check after a short delay to pick up the transition
    const monitorQueue = getMonitorQueue();
    await monitorQueue.add('health-check-restart', {}, { delay: 15000 });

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

  // SSE stream for provisioning progress
  fastify.get<{ Params: { id: string }; Querystring: { token?: string } }>(
    '/:id/provision-stream',
    async (request, reply) => {
      // Verify ownership
      const [instance] = await fastify.db
        .select()
        .from(instances)
        .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
        .limit(1);

      if (!instance) {
        throw new NotFoundError('Instance');
      }

      // Hijack the response for raw streaming
      reply.hijack();

      const raw = reply.raw;
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || 'http://localhost:6100',
        'Access-Control-Allow-Credentials': 'true',
      });

      // Send current state from Redis hash immediately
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
        raw.write(`data: ${JSON.stringify(progress)}\n\n`);
      }

      // Create a dedicated subscriber connection (ioredis requires it for subscriptions)
      const subscriber = fastify.redis.duplicate();
      const channel = `provision:events:${instance.id}`;

      subscriber.subscribe(channel, (err) => {
        if (err) {
          fastify.log.error({ err, instanceId: instance.id }, 'SSE subscribe error');
          raw.end();
          return;
        }
      });

      subscriber.on('message', (_ch: string, message: string) => {
        raw.write(`data: ${message}\n\n`);

        // Close on complete or error
        try {
          const parsed = JSON.parse(message) as ProvisioningProgress;
          if (parsed.step === 'complete' || parsed.step === 'error') {
            setTimeout(() => {
              subscriber.unsubscribe(channel);
              subscriber.quit();
              raw.end();
            }, 500);
          }
        } catch {
          // ignore parse errors
        }
      });

      // Heartbeat every 15s to keep connection alive
      const heartbeat = setInterval(() => {
        raw.write(': heartbeat\n\n');
      }, 15000);

      // Cleanup on client disconnect
      request.raw.on('close', () => {
        clearInterval(heartbeat);
        subscriber.unsubscribe(channel).catch(() => {});
        subscriber.quit().catch(() => {});
      });
    }
  );

  // Polling fallback for provisioning progress
  fastify.get<{ Params: { id: string } }>('/:id/provision-status', async (request) => {
    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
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

      return {
        success: true,
        data: progress,
      };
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
            ? 'Your Moltbot is live!'
            : instance.status === 'error'
              ? instance.errorMessage || 'Unknown error'
              : 'Waiting to start...',
        updatedAt: instance.updatedAt.toISOString(),
        ...(instance.errorMessage && { error: instance.errorMessage }),
      } as ProvisioningProgress,
    };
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
