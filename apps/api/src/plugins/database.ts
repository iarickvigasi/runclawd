import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { createDatabase, type Database } from '@clawdbot/db';

declare module 'fastify' {
  interface FastifyInstance {
    db: Database;
  }
}

const databasePluginAsync: FastifyPluginAsync = async (fastify) => {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const db = createDatabase(connectionString);

  fastify.decorate('db', db);

  fastify.log.info('Database connection established');
};

export const databasePlugin = fp(databasePluginAsync, {
  name: 'database',
});
