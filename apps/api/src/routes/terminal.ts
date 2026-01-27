import { FastifyPluginAsync } from 'fastify';
import { eq, and } from 'drizzle-orm';
import { instances, activityLogs } from '@clawdbot/db/schema';
import { NotFoundError } from '../lib/errors.js';

export const terminalRoutes: FastifyPluginAsync = async (fastify) => {
  // WebSocket terminal connection
  fastify.get<{ Params: { id: string } }>(
    '/:id',
    { websocket: true },
    async (socket, request) => {
      // Authenticate request
      try {
        await fastify.authenticate(request);
      } catch {
        socket.send(JSON.stringify({ type: 'error', message: 'Authentication required' }));
        socket.close();
        return;
      }

      const instanceId = request.params.id;

      // Get instance
      const [instance] = await fastify.db
        .select()
        .from(instances)
        .where(and(eq(instances.id, instanceId), eq(instances.userId, request.user!.id)))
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

      if (!instance.tailscaleIp) {
        socket.send(JSON.stringify({ type: 'error', message: 'Instance not accessible' }));
        socket.close();
        return;
      }

      // Log terminal connection
      await fastify.db.insert(activityLogs).values({
        instanceId: instance.id,
        userId: request.user!.id,
        action: 'terminal.connected',
      });

      // Create terminal connection
      try {
        await fastify.services.terminal.createConnection(
          instance.id,
          request.user!.id,
          instance.tailscaleIp,
          socket
        );
      } catch (error) {
        fastify.log.error(error, 'Failed to create terminal connection');
        socket.send(JSON.stringify({ type: 'error', message: 'Failed to connect to instance' }));
        socket.close();
        return;
      }

      // Log disconnection on close
      socket.on('close', async () => {
        await fastify.db.insert(activityLogs).values({
          instanceId: instance.id,
          userId: request.user!.id,
          action: 'terminal.disconnected',
        });
      });
    }
  );

  // Check terminal availability (non-WebSocket)
  fastify.get<{ Params: { id: string } }>('/:id/status', async (request) => {
    await fastify.authenticate(request);

    const [instance] = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.id, request.params.id), eq(instances.userId, request.user!.id)))
      .limit(1);

    if (!instance) {
      throw new NotFoundError('Instance');
    }

    const isConnected = fastify.services.terminal.isConnected(instance.id, request.user!.id);

    return {
      success: true,
      data: {
        available: instance.status === 'running' && !!instance.tailscaleIp,
        connected: isConnected,
        instanceStatus: instance.status,
      },
    };
  });
};
