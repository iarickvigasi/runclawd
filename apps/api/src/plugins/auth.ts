import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { clerkPlugin, getAuth } from '@clerk/fastify';
import { eq } from 'drizzle-orm';
import { users } from '@clawdbot/db/schema';
import type { User } from '@clawdbot/db';
import { UnauthorizedError } from '../lib/errors.js';

declare module 'fastify' {
  interface FastifyRequest {
    user?: User;
  }
}

const authPluginAsync: FastifyPluginAsync = async (fastify) => {
  // Register Clerk plugin
  await fastify.register(clerkPlugin, {
    publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY,
  });

  // Add authentication decorator
  fastify.decorateRequest('user', undefined);

  // Auth prehandler to load user from database
  fastify.decorate('authenticate', async (request: FastifyRequest) => {
    const auth = getAuth(request);

    // Support ?token= query param for SSE endpoints (EventSource can't set headers)
    if (!auth.userId) {
      const queryToken = (request.query as Record<string, string>)?.token;
      if (queryToken) {
        // Set the authorization header so Clerk can verify it
        request.headers.authorization = `Bearer ${queryToken}`;
        const retryAuth = getAuth(request);
        if (retryAuth.userId) {
          // Re-run with the token set
          return fastify.authenticate(request);
        }
      }
      throw new UnauthorizedError('Authentication required');
    }

    const [user] = await fastify.db
      .select()
      .from(users)
      .where(eq(users.clerkId, auth.userId))
      .limit(1);

    if (!user) {
      // Create user if doesn't exist (first-time sign in)
      const [newUser] = await fastify.db
        .insert(users)
        .values({
          clerkId: auth.userId,
          email: auth.sessionClaims?.email as string || '',
        })
        .returning();

      request.user = newUser;
    } else {
      request.user = user;
    }
  });
};

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
}

export const authPlugin = fp(authPluginAsync, {
  name: 'auth',
  dependencies: ['database'],
});
