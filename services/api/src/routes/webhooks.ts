import { verifyWebhook } from '@shikigami/auth/fastify';
import { errorResponse } from '@shikigami/types';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { FastifyInstance } from 'fastify';
import type * as schema from '../db/schema.js';
import { users } from '../db/schema.js';

interface WebhookRouteOptions {
  db: PostgresJsDatabase<typeof schema>;
}

export async function webhookRoutes(
  fastify: FastifyInstance,
  opts: WebhookRouteOptions,
) {
  const { db } = opts;

  fastify.post('/api/webhooks', async (request, reply) => {
    let evt: Awaited<ReturnType<typeof verifyWebhook>>;
    try {
      evt = await verifyWebhook(request);
    } catch (e) {
      fastify.log.warn(
        { error: (e as Error).message },
        'Webhook verification failed',
      );
      return reply
        .status(400)
        .send(
          errorResponse(
            'WEBHOOK_INVALID',
            'Webhook signature verification failed',
          ),
        );
    }

    const eventType = evt.type;

    if (eventType === 'user.created' || eventType === 'user.updated') {
      const { id: clerkId, email_addresses, first_name, last_name } = evt.data;

      const primaryEmail =
        email_addresses?.[0]?.email_address ?? 'unknown@webhook';
      const name = [first_name, last_name].filter(Boolean).join(' ') || null;

      if (eventType === 'user.created') {
        await db
          .insert(users)
          .values({
            clerkId,
            email: primaryEmail,
            name,
          })
          .onConflictDoUpdate({
            target: users.clerkId,
            set: {
              email: primaryEmail,
              name,
              updatedAt: new Date(),
            },
          });

        fastify.log.info({ clerkId }, 'User created via webhook');
      } else {
        await db
          .update(users)
          .set({
            email: primaryEmail,
            name,
            updatedAt: new Date(),
          })
          .where(eq(users.clerkId, clerkId));

        fastify.log.info({ clerkId }, 'User updated via webhook');
      }
    } else {
      fastify.log.debug({ eventType }, 'Unhandled webhook event type');
    }

    return reply.send({ ok: true });
  });
}
