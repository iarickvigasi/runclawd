import { successResponse } from '@shikigami/types';
import type { FastifyInstance } from 'fastify';

const startTime = Date.now();

export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get('/health', async (_request, reply) => {
    return reply.send(
      successResponse({
        service: 'api',
        status: 'healthy',
        uptime: (Date.now() - startTime) / 1000,
        timestamp: new Date().toISOString(),
      }),
    );
  });
}
