import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, inArray, and, desc } from 'drizzle-orm';
import { users, subscriptions, instances } from '@clawdbot/db/schema';
import { BadRequestError } from '../lib/errors.js';
import { getProvisionQueue } from '../jobs/index.js';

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
      await fastify.db.update(users).set({ stripeCustomerId }).where(eq(users.id, user.id));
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

  // Verify checkout session and create instance (eliminates webhook dependency)
  fastify.post<{ Body: { sessionId: string } }>('/verify-checkout', async (request) => {
    const { sessionId } = z.object({ sessionId: z.string().min(1) }).parse(request.body);
    const user = request.user!;

    // Retrieve the checkout session from Stripe
    const session = await fastify.services.stripe.getCheckoutSession(sessionId);
    if (!session) {
      throw new BadRequestError('Invalid checkout session');
    }

    // Verify payment was successful
    if (session.payment_status !== 'paid') {
      throw new BadRequestError('Payment not completed');
    }

    // Verify the session belongs to this user
    const customerId = session.customer as string;
    if (customerId !== user.stripeCustomerId) {
      throw new BadRequestError('Session does not belong to this user');
    }

    // Check if user already has a recent pending/provisioning/starting instance (idempotent)
    const existingInstances = await fastify.db
      .select()
      .from(instances)
      .where(
        and(
          eq(instances.userId, user.id),
          inArray(instances.status, ['pending', 'provisioning', 'starting'])
        )
      )
      .orderBy(desc(instances.createdAt))
      .limit(1);

    if (existingInstances.length > 0) {
      return {
        success: true,
        data: existingInstances[0],
      };
    }

    // Also check for recently running instances (webhook may have already completed everything)
    const recentRunning = await fastify.db
      .select()
      .from(instances)
      .where(and(eq(instances.userId, user.id), eq(instances.status, 'running')))
      .orderBy(desc(instances.createdAt))
      .limit(1);

    if (recentRunning.length > 0) {
      const createdAt = new Date(recentRunning[0].createdAt).getTime();
      const fiveMinAgo = Date.now() - 5 * 60 * 1000;
      if (createdAt > fiveMinAgo) {
        return {
          success: true,
          data: recentRunning[0],
        };
      }
    }

    // Create instance + subscription + queue provision job
    const plan = (session.metadata?.plan || 'starter') as 'starter' | 'pro' | 'enterprise';
    const subscriptionId = session.subscription as string;
    const instanceCustomerId = `cust-${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`;

    const [instance] = await fastify.db
      .insert(instances)
      .values({
        userId: user.id,
        customerId: instanceCustomerId,
        plan,
        status: 'pending',
      })
      .returning();

    // Create subscription record if we have a Stripe subscription
    if (subscriptionId) {
      const stripeSubscription = await fastify.services.stripe.getSubscription(subscriptionId);
      if (stripeSubscription) {
        await fastify.db.insert(subscriptions).values({
          userId: user.id,
          instanceId: instance.id,
          stripeSubscriptionId: subscriptionId,
          status: 'active',
          currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
          currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        });
      }
    }

    // Queue provisioning job
    const queue = getProvisionQueue();
    await queue.add('provision', {
      instanceId: instance.id,
      userId: user.id,
      plan,
    });

    // Send welcome email
    await fastify.services.email.sendWelcomeEmail(user.email, user.email.split('@')[0]);

    fastify.log.info({ instanceId: instance.id, plan }, 'Instance created from verify-checkout');

    return {
      success: true,
      data: instance,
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
