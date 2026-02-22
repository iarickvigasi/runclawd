import { getAuth } from '@shikigami/auth/fastify';
import { errorResponse, successResponse } from '@shikigami/types';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { FastifyInstance } from 'fastify';
import type * as schema from '../db/schema.js';
import { users } from '../db/schema.js';

interface UserRouteOptions {
  db: PostgresJsDatabase<typeof schema>;
}

export async function userRoutes(
  fastify: FastifyInstance,
  opts: UserRouteOptions,
) {
  const { db } = opts;

  fastify.get('/api/users/me', async (request, reply) => {
    const auth = getAuth(request);

    if (!auth.userId) {
      return reply
        .status(401)
        .send(errorResponse('AUTH_UNAUTHENTICATED', 'Not authenticated'));
    }

    const clerkId = auth.userId;

    // Look up local user by clerkId
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, clerkId))
      .limit(1);

    if (existing.length > 0) {
      return reply.send(successResponse(existing[0]));
    }

    // On-demand user creation: webhook hasn't arrived yet (race condition)
    // Insert a minimal record -- the webhook will upsert with full data when it arrives
    const [newUser] = await db
      .insert(users)
      .values({
        clerkId,
        email: 'pending@webhook',
        name: null,
      })
      .onConflictDoUpdate({
        target: users.clerkId,
        set: {
          updatedAt: new Date(),
        },
      })
      .returning();

    fastify.log.info(
      { clerkId },
      'User created on-demand (webhook race condition)',
    );

    return reply.send(successResponse(newUser));
  });
}
