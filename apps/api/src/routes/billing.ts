import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { users, subscriptions, instances } from '@clawdbot/db/schema';
import { BadRequestError } from '../lib/errors.js';

const checkoutSchema = z.object({
  plan: z.enum(['starter', 'pro', 'enterprise']),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
});

export const billingRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication
  fastify.addHook('preHandler', fastify.authenticate);

  // Create checkout session
  fastify.post<{ Body: z.infer<typeof checkoutSchema> }>('/checkout', async (request) => {
    const body = checkoutSchema.parse(request.body);
    const user = request.user!;

    // Create or get Stripe customer
    let stripeCustomerId = user.stripeCustomerId;

    if (!stripeCustomerId) {
      const customer = await fastify.services.stripe.createCustomer(user.email);
      stripeCustomerId = customer.id;

      // Update user with Stripe customer ID
      await fastify.db
        .update(users)
        .set({ stripeCustomerId })
        .where(eq(users.id, user.id));
    }

    // Create checkout session
    const session = await fastify.services.stripe.createCheckoutSession(stripeCustomerId, {
      plan: body.plan,
      successUrl: body.successUrl,
      cancelUrl: body.cancelUrl,
    });

    return {
      success: true,
      data: {
        url: session.url,
        sessionId: session.id,
      },
    };
  });

  // Create billing portal session
  fastify.post<{ Body: { returnUrl: string } }>('/portal', async (request) => {
    const user = request.user!;

    if (!user.stripeCustomerId) {
      throw new BadRequestError('No billing account found');
    }

    const session = await fastify.services.stripe.createBillingPortalSession(
      user.stripeCustomerId,
      request.body.returnUrl
    );

    return {
      success: true,
      data: {
        url: session.url,
      },
    };
  });

  // Get user's subscriptions
  fastify.get('/subscriptions', async (request) => {
    const userSubscriptions = await fastify.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, request.user!.id));

    return {
      success: true,
      data: userSubscriptions,
    };
  });

  // Get billing overview
  fastify.get('/overview', async (request) => {
    const user = request.user!;

    const [userSubscriptions, userInstances] = await Promise.all([
      fastify.db.select().from(subscriptions).where(eq(subscriptions.userId, user.id)),
      fastify.db.select().from(instances).where(eq(instances.userId, user.id)),
    ]);

    const activeSubscriptions = userSubscriptions.filter((s) => s.status === 'active');

    return {
      success: true,
      data: {
        hasStripeAccount: !!user.stripeCustomerId,
        activeSubscriptions: activeSubscriptions.length,
        totalInstances: userInstances.length,
        subscriptions: userSubscriptions,
      },
    };
  });
};
