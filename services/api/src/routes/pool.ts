import { errorResponse, successResponse } from '@shikigami/types';
import type { FastifyInstance } from 'fastify';
import type { PoolManager } from '../pool/manager.js';

interface PoolRouteOptions {
  poolManager: PoolManager;
  internalAuthSecret: string;
}

/**
 * Pool management routes.
 * These are INTERNAL routes (service-to-service auth, NOT Clerk-protected).
 * All routes require Bearer token matching INTERNAL_AUTH_SECRET.
 */
export async function poolRoutes(
  fastify: FastifyInstance,
  opts: PoolRouteOptions,
) {
  const { poolManager, internalAuthSecret } = opts;

  // Internal auth hook for all routes in this scope
  fastify.addHook('onRequest', async (request, reply) => {
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply
        .status(401)
        .send(errorResponse('AUTH_REQUIRED', 'Bearer token required'));
    }

    const token = authHeader.slice(7);
    if (token !== internalAuthSecret) {
      return reply
        .status(403)
        .send(errorResponse('AUTH_INVALID', 'Invalid internal auth token'));
    }
  });

  /**
   * GET /api/pool/status -- Returns pool status counts.
   */
  fastify.get('/api/pool/status', async (_request, reply) => {
    const status = await poolManager.getPoolStatus();
    return reply.send(successResponse(status));
  });

  /**
   * POST /api/pool/replenish -- Triggers pool replenishment.
   */
  fastify.post('/api/pool/replenish', async (_request, reply) => {
    // Fire-and-forget replenishment
    poolManager.checkAndReplenish().catch((e) => {
      fastify.log.error(e, 'Replenishment triggered via API failed');
    });

    return reply.send(
      successResponse({ message: 'replenishment triggered' }),
    );
  });

  /**
   * POST /api/pool/claim -- Claim a VPS for a user.
   */
  fastify.post('/api/pool/claim', async (request, reply) => {
    const body = request.body as { userId?: string } | null;

    if (!body?.userId || typeof body.userId !== 'string') {
      return reply
        .status(400)
        .send(
          errorResponse(
            'INVALID_REQUEST',
            'userId is required and must be a string',
          ),
        );
    }

    const result = await poolManager.claimVps(body.userId);

    if (!result.ok) {
      return reply
        .status(503)
        .send(errorResponse(result.error.code, result.error.message));
    }

    return reply.send(successResponse(result.data));
  });
}
