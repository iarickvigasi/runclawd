import { getAuth } from '@shikigami/auth/fastify';
import { errorResponse, successResponse } from '@shikigami/types';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { FastifyInstance } from 'fastify';
import type * as schema from '../db/schema.js';
import { users } from '../db/schema.js';
import type { OnboardingOrchestrator } from '../services/onboarding-orchestrator.js';

interface OnboardingRouteOptions {
  db: PostgresJsDatabase<typeof schema>;
  orchestrator: OnboardingOrchestrator;
}

/**
 * Onboarding API routes.
 * All routes are Clerk-protected (registered inside the Clerk scope).
 *
 * POST /api/onboarding/start - Start the onboarding pipeline
 * GET /api/onboarding/status/:sessionId - SSE stream of provisioning status
 */
export async function onboardingRoutes(
  fastify: FastifyInstance,
  opts: OnboardingRouteOptions,
) {
  const { db, orchestrator } = opts;

  /**
   * POST /api/onboarding/start
   * Starts the onboarding pipeline for the authenticated user.
   * Body: { name: string } -- the Shikigami display name
   */
  fastify.post('/api/onboarding/start', async (request, reply) => {
    const auth = getAuth(request);

    if (!auth.userId) {
      return reply
        .status(401)
        .send(errorResponse('AUTH_UNAUTHENTICATED', 'Not authenticated'));
    }

    const clerkId = auth.userId;
    const body = request.body as { name?: string } | null;

    // Validate name
    if (!body?.name || typeof body.name !== 'string') {
      return reply
        .status(400)
        .send(
          errorResponse(
            'INVALID_REQUEST',
            'name is required and must be a non-empty string',
          ),
        );
    }

    const name = body.name.trim();

    if (name.length === 0) {
      return reply
        .status(400)
        .send(errorResponse('INVALID_REQUEST', 'name must not be empty'));
    }

    if (name.length > 30) {
      return reply
        .status(400)
        .send(
          errorResponse(
            'INVALID_REQUEST',
            'name must be 30 characters or fewer',
          ),
        );
    }

    // Handle webhook race condition: ensure user record exists
    let userRecord = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, clerkId))
      .limit(1);

    if (userRecord.length === 0) {
      // On-demand user creation (same pattern as /api/users/me)
      const claims = auth.sessionClaims as Record<string, unknown> | undefined;
      const email =
        (claims?.email as string) ||
        (claims?.primary_email_address as string) ||
        'pending@webhook';

      const [newUser] = await db
        .insert(users)
        .values({
          clerkId,
          email,
          name: null,
        })
        .onConflictDoUpdate({
          target: users.clerkId,
          set: { updatedAt: new Date() },
        })
        .returning();

      userRecord = [newUser];

      fastify.log.info(
        { clerkId },
        'User created on-demand during onboarding (webhook race condition)',
      );
    }

    const user = userRecord[0];

    // Start onboarding
    const result = await orchestrator.startOnboarding(
      user.id,
      name,
      user.email,
    );

    if (!result.ok) {
      const statusCode =
        result.error.code === 'ALREADY_HAS_SHIKIGAMI' ? 409 : 500;
      return reply
        .status(statusCode)
        .send(errorResponse(result.error.code, result.error.message));
    }

    return reply.send(successResponse({ sessionId: result.data }));
  });

  /**
   * GET /api/onboarding/status/:sessionId
   * SSE endpoint that streams provisioning status updates.
   * Uses manual SSE (reply.raw.write) for Fastify 5 compatibility.
   */
  fastify.get('/api/onboarding/status/:sessionId', async (request, reply) => {
    const auth = getAuth(request);

    if (!auth.userId) {
      return reply
        .status(401)
        .send(errorResponse('AUTH_UNAUTHENTICATED', 'Not authenticated'));
    }

    const { sessionId } = request.params as { sessionId: string };

    // Set SSE headers
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // Disable nginx buffering if behind proxy
    });

    const startTime = Date.now();
    const TIMEOUT_MS = 60_000; // 60 second timeout

    // Poll session status and emit events
    const interval = setInterval(() => {
      const session = orchestrator.getSession(sessionId);

      if (!session) {
        reply.raw.write(`data: ${JSON.stringify({ status: 'not_found' })}\n\n`);
        clearInterval(interval);
        reply.raw.end();
        return;
      }

      reply.raw.write(
        `data: ${JSON.stringify({
          status: session.status,
          slug: session.slug,
          subdomain: session.subdomain,
          error: session.error,
        })}\n\n`,
      );

      // End stream on terminal states
      if (
        session.status === 'ready' ||
        session.status === 'failed' ||
        session.status === 'queued'
      ) {
        clearInterval(interval);
        reply.raw.end();
        return;
      }

      // 60-second timeout: if still not ready, mark as queued
      if (Date.now() - startTime > TIMEOUT_MS) {
        session.status = 'queued';
        reply.raw.write(
          `data: ${JSON.stringify({
            status: 'queued',
            slug: session.slug,
            subdomain: session.subdomain,
            error: 'Provisioning timed out -- you will be notified when ready',
          })}\n\n`,
        );
        clearInterval(interval);
        reply.raw.end();
        return;
      }
    }, 1000);

    // Clean up interval on client disconnect
    request.raw.on('close', () => {
      clearInterval(interval);
    });
  });
}
