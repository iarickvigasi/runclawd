import { FastifyPluginAsync } from 'fastify';
import { eq, and, inArray } from 'drizzle-orm';
import { users, instances, subscriptions } from '@clawdbot/db/schema';
import { getProvisionQueue } from '../jobs/index.js';
import type Stripe from 'stripe';

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  // Stripe webhook handler
  fastify.post('/stripe', {
    config: {
      rawBody: true,
    },
    handler: async (request, reply) => {
      const signature = request.headers['stripe-signature'] as string;

      if (!signature) {
        return reply.status(400).send({ error: 'Missing signature' });
      }

      let event: Stripe.Event;

      try {
        event = fastify.services.stripe.constructWebhookEvent(request.rawBody as Buffer, signature);
      } catch (err) {
        fastify.log.error(err, 'Stripe webhook signature verification failed');
        return reply.status(400).send({ error: 'Invalid signature' });
      }

      fastify.log.info({ type: event.type }, 'Stripe webhook received');

      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          await handleCheckoutCompleted(fastify, session);
          break;
        }

        case 'customer.subscription.updated': {
          const subscription = event.data.object as Stripe.Subscription;
          await handleSubscriptionUpdated(fastify, subscription);
          break;
        }

        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          await handleSubscriptionDeleted(fastify, subscription);
          break;
        }

        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice;
          await handlePaymentFailed(fastify, invoice);
          break;
        }

        default:
          fastify.log.info({ type: event.type }, 'Unhandled webhook event');
      }

      return { received: true };
    },
  });
};

async function handleCheckoutCompleted(
  fastify: any,
  session: Stripe.Checkout.Session
): Promise<void> {
  const customerId = session.customer as string;
  const subscriptionId = session.subscription as string;
  const plan = (session.metadata?.plan || 'starter') as 'starter' | 'pro' | 'enterprise';

  // Find user by Stripe customer ID
  const [user] = await fastify.db
    .select()
    .from(users)
    .where(eq(users.stripeCustomerId, customerId))
    .limit(1);

  if (!user) {
    fastify.log.error({ customerId }, 'User not found for checkout session');
    return;
  }

  // Idempotency: check if verify-checkout already created an instance for this user
  const existingInstances = await fastify.db
    .select()
    .from(instances)
    .where(
      and(
        eq(instances.userId, user.id),
        inArray(instances.status, ['pending', 'provisioning', 'starting', 'running'])
      )
    )
    .limit(1);

  if (existingInstances.length > 0) {
    fastify.log.info(
      { instanceId: existingInstances[0].id },
      'Instance already exists for user, skipping webhook creation'
    );
    return;
  }

  // Generate customer ID for instance
  const instanceCustomerId = `cust-${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`;

  // Create instance
  const [instance] = await fastify.db
    .insert(instances)
    .values({
      userId: user.id,
      customerId: instanceCustomerId,
      plan,
      status: 'pending',
    })
    .returning();

  // Get subscription details from Stripe
  const stripeSubscription = await fastify.services.stripe.getSubscription(subscriptionId);

  if (stripeSubscription) {
    // Create subscription record
    await fastify.db.insert(subscriptions).values({
      userId: user.id,
      instanceId: instance.id,
      stripeSubscriptionId: subscriptionId,
      status: 'active',
      currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
      currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
    });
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

  fastify.log.info({ instanceId: instance.id, plan }, 'Instance created from checkout');
}

async function handleSubscriptionUpdated(
  fastify: any,
  stripeSubscription: Stripe.Subscription
): Promise<void> {
  const [subscription] = await fastify.db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, stripeSubscription.id))
    .limit(1);

  if (!subscription) {
    return;
  }

  // Map Stripe status to our status
  let status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'paused' = 'active';
  switch (stripeSubscription.status) {
    case 'active':
      status = 'active';
      break;
    case 'canceled':
      status = 'canceled';
      break;
    case 'past_due':
      status = 'past_due';
      break;
    case 'trialing':
      status = 'trialing';
      break;
    case 'paused':
      status = 'paused';
      break;
  }

  await fastify.db
    .update(subscriptions)
    .set({
      status,
      currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
      currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
      cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
    })
    .where(eq(subscriptions.id, subscription.id));
}

async function handleSubscriptionDeleted(
  fastify: any,
  stripeSubscription: Stripe.Subscription
): Promise<void> {
  const [subscription] = await fastify.db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, stripeSubscription.id))
    .limit(1);

  if (!subscription) {
    return;
  }

  // Update subscription status
  await fastify.db
    .update(subscriptions)
    .set({ status: 'canceled' })
    .where(eq(subscriptions.id, subscription.id));

  // Get instance and user
  const [instance] = await fastify.db
    .select()
    .from(instances)
    .where(eq(instances.id, subscription.instanceId))
    .limit(1);

  const [user] = await fastify.db
    .select()
    .from(users)
    .where(eq(users.id, subscription.userId))
    .limit(1);

  if (instance && user) {
    // Queue deprovisioning (with grace period)
    const queue = getProvisionQueue();
    await queue.add(
      'deprovision',
      {
        instanceId: instance.id,
        serverId: instance.serverId,
        volumeId: instance.volumeId,
      },
      {
        delay: 7 * 24 * 60 * 60 * 1000, // 7 days grace period
      }
    );

    // Send cancellation email
    await fastify.services.email.sendSubscriptionCanceledEmail(
      user.email,
      user.email.split('@')[0]
    );
  }
}

async function handlePaymentFailed(fastify: any, invoice: Stripe.Invoice): Promise<void> {
  const customerId = invoice.customer as string;

  const [user] = await fastify.db
    .select()
    .from(users)
    .where(eq(users.stripeCustomerId, customerId))
    .limit(1);

  if (user) {
    fastify.log.warn({ userId: user.id }, 'Payment failed for user');
    // Could send payment failed email here
  }
}
