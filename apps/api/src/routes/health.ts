import { FastifyPluginAsync } from 'fastify';

export const healthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '0.1.0',
    };
  });

  fastify.get('/ready', async () => {
    // Check database connection
    try {
      await fastify.db.execute('SELECT 1');
    } catch {
      return {
        status: 'error',
        message: 'Database connection failed',
      };
    }

    // Check Redis connection
    try {
      await fastify.redis.ping();
    } catch {
      return {
        status: 'error',
        message: 'Redis connection failed',
      };
    }

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  });
};
