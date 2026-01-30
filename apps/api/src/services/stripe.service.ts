import Stripe from 'stripe';
import type { PlanType, CheckoutSessionInput } from '@clawdbot/types';
import { getPlanById } from '@clawdbot/config';

interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
}

export class StripeService {
  private stripe: Stripe;
  private webhookSecret: string;

  constructor(config: StripeConfig) {
    this.stripe = new Stripe(config.secretKey, {
      apiVersion: '2025-02-24.acacia',
    });
    this.webhookSecret = config.webhookSecret;
  }

  async createCustomer(email: string, name?: string): Promise<Stripe.Customer> {
    return this.stripe.customers.create({
      email,
      name,
      metadata: {
        source: 'openclaw',
      },
    });
  }

  async getCustomer(customerId: string): Promise<Stripe.Customer | null> {
    try {
      const customer = await this.stripe.customers.retrieve(customerId);
      if (customer.deleted) {
        return null;
      }
      return customer as Stripe.Customer;
    } catch {
      return null;
    }
  }

  async createCheckoutSession(
    customerId: string,
    input: CheckoutSessionInput
  ): Promise<Stripe.Checkout.Session> {
    const plan = getPlanById(input.plan);
    if (!plan) {
      throw new Error(`Invalid plan: ${input.plan}`);
    }

    return this.stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [
        {
          price: plan.priceId,
          quantity: 1,
        },
      ],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      subscription_data: {
        metadata: {
          plan: input.plan,
        },
      },
      metadata: {
        plan: input.plan,
      },
    });
  }

  async createBillingPortalSession(
    customerId: string,
    returnUrl: string
  ): Promise<Stripe.BillingPortal.Session> {
    return this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
  }

  async getSubscription(subscriptionId: string): Promise<Stripe.Subscription | null> {
    try {
      return await this.stripe.subscriptions.retrieve(subscriptionId);
    } catch {
      return null;
    }
  }

  async cancelSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    return this.stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });
  }

  async reactivateSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    return this.stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: false,
    });
  }

  async getCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session | null> {
    try {
      return await this.stripe.checkout.sessions.retrieve(sessionId);
    } catch {
      return null;
    }
  }

  constructWebhookEvent(payload: Buffer, signature: string): Stripe.Event {
    return this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
  }

  getPlanFromPriceId(priceId: string): PlanType | null {
    const plans: PlanType[] = ['starter', 'pro', 'enterprise'];
    for (const planId of plans) {
      const plan = getPlanById(planId);
      if (plan?.priceId === priceId) {
        return planId;
      }
    }
    return null;
  }
}
