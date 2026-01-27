import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type Stripe from 'stripe';

import { StripeService } from '../../src/services/stripe.service.js';

// Mock Stripe constructor and its nested API methods
const mockCustomersCreate = vi.fn();
const mockCustomersRetrieve = vi.fn();
const mockCheckoutSessionsCreate = vi.fn();
const mockBillingPortalSessionsCreate = vi.fn();
const mockSubscriptionsRetrieve = vi.fn();
const mockSubscriptionsUpdate = vi.fn();
const mockWebhooksConstructEvent = vi.fn();

vi.mock('stripe', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      customers: {
        create: mockCustomersCreate,
        retrieve: mockCustomersRetrieve,
      },
      checkout: {
        sessions: {
          create: mockCheckoutSessionsCreate,
        },
      },
      billingPortal: {
        sessions: {
          create: mockBillingPortalSessionsCreate,
        },
      },
      subscriptions: {
        retrieve: mockSubscriptionsRetrieve,
        update: mockSubscriptionsUpdate,
      },
      webhooks: {
        constructEvent: mockWebhooksConstructEvent,
      },
    })),
  };
});

vi.mock('@clawdbot/config', () => ({
  getPlanById: vi.fn((planId: string) => {
    const plans: Record<string, { id: string; priceId: string; name: string; price: number }> = {
      starter: { id: 'starter', priceId: 'price_starter', name: 'Starter', price: 29 },
      pro: { id: 'pro', priceId: 'price_pro', name: 'Pro', price: 79 },
      enterprise: { id: 'enterprise', priceId: 'price_enterprise', name: 'Enterprise', price: 199 },
    };
    return plans[planId] ?? undefined;
  }),
}));

describe('StripeService', () => {
  let service: StripeService;

  const TEST_SECRET_KEY = 'sk_test_abc123';
  const TEST_WEBHOOK_SECRET = 'whsec_test456';

  beforeEach(() => {
    service = new StripeService({
      secretKey: TEST_SECRET_KEY,
      webhookSecret: TEST_WEBHOOK_SECRET,
    });

    mockCustomersCreate.mockReset();
    mockCustomersRetrieve.mockReset();
    mockCheckoutSessionsCreate.mockReset();
    mockBillingPortalSessionsCreate.mockReset();
    mockSubscriptionsRetrieve.mockReset();
    mockSubscriptionsUpdate.mockReset();
    mockWebhooksConstructEvent.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createCustomer', () => {
    it('calls stripe.customers.create with email, name, and metadata', async () => {
      const mockCustomer = {
        id: 'cus_123',
        email: 'user@example.com',
        name: 'Test User',
        metadata: { source: 'clawdbot' },
      } as unknown as Stripe.Customer;

      mockCustomersCreate.mockResolvedValueOnce(mockCustomer);

      const result = await service.createCustomer('user@example.com', 'Test User');

      expect(mockCustomersCreate).toHaveBeenCalledWith({
        email: 'user@example.com',
        name: 'Test User',
        metadata: { source: 'clawdbot' },
      });
      expect(result).toEqual(mockCustomer);
    });

    it('calls stripe.customers.create without name when not provided', async () => {
      const mockCustomer = {
        id: 'cus_456',
        email: 'noname@example.com',
        metadata: { source: 'clawdbot' },
      } as unknown as Stripe.Customer;

      mockCustomersCreate.mockResolvedValueOnce(mockCustomer);

      const result = await service.createCustomer('noname@example.com');

      expect(mockCustomersCreate).toHaveBeenCalledWith({
        email: 'noname@example.com',
        name: undefined,
        metadata: { source: 'clawdbot' },
      });
      expect(result).toEqual(mockCustomer);
    });
  });

  describe('getCustomer', () => {
    it('returns customer when found', async () => {
      const mockCustomer = {
        id: 'cus_123',
        email: 'user@example.com',
        deleted: undefined,
      } as unknown as Stripe.Customer;

      mockCustomersRetrieve.mockResolvedValueOnce(mockCustomer);

      const result = await service.getCustomer('cus_123');

      expect(mockCustomersRetrieve).toHaveBeenCalledWith('cus_123');
      expect(result).toEqual(mockCustomer);
    });

    it('returns null when customer is deleted', async () => {
      const deletedCustomer = {
        id: 'cus_deleted',
        deleted: true,
      } as unknown as Stripe.DeletedCustomer;

      mockCustomersRetrieve.mockResolvedValueOnce(deletedCustomer);

      const result = await service.getCustomer('cus_deleted');

      expect(result).toBeNull();
    });

    it('returns null on error', async () => {
      mockCustomersRetrieve.mockRejectedValueOnce(new Error('Customer not found'));

      const result = await service.getCustomer('cus_nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('createCheckoutSession', () => {
    it('calls checkout.sessions.create with correct parameters', async () => {
      const mockSession = {
        id: 'cs_123',
        url: 'https://checkout.stripe.com/session/cs_123',
      } as unknown as Stripe.Checkout.Session;

      mockCheckoutSessionsCreate.mockResolvedValueOnce(mockSession);

      const result = await service.createCheckoutSession('cus_123', {
        plan: 'starter',
        successUrl: 'https://app.example.com/success',
        cancelUrl: 'https://app.example.com/cancel',
      });

      expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith({
        customer: 'cus_123',
        mode: 'subscription',
        line_items: [{ price: 'price_starter', quantity: 1 }],
        success_url: 'https://app.example.com/success',
        cancel_url: 'https://app.example.com/cancel',
        subscription_data: { metadata: { plan: 'starter' } },
        metadata: { plan: 'starter' },
      });
      expect(result).toEqual(mockSession);
    });

    it('throws error for invalid plan', async () => {
      await expect(
        service.createCheckoutSession('cus_123', {
          plan: 'invalid_plan' as any,
          successUrl: 'https://app.example.com/success',
          cancelUrl: 'https://app.example.com/cancel',
        })
      ).rejects.toThrow('Invalid plan: invalid_plan');

      expect(mockCheckoutSessionsCreate).not.toHaveBeenCalled();
    });
  });

  describe('createBillingPortalSession', () => {
    it('calls billingPortal.sessions.create with customer and return URL', async () => {
      const mockPortalSession = {
        id: 'bps_123',
        url: 'https://billing.stripe.com/session/bps_123',
      } as unknown as Stripe.BillingPortal.Session;

      mockBillingPortalSessionsCreate.mockResolvedValueOnce(mockPortalSession);

      const result = await service.createBillingPortalSession(
        'cus_123',
        'https://app.example.com/dashboard'
      );

      expect(mockBillingPortalSessionsCreate).toHaveBeenCalledWith({
        customer: 'cus_123',
        return_url: 'https://app.example.com/dashboard',
      });
      expect(result).toEqual(mockPortalSession);
    });
  });

  describe('getSubscription', () => {
    it('returns subscription when found', async () => {
      const mockSubscription = {
        id: 'sub_123',
        status: 'active',
        customer: 'cus_123',
      } as unknown as Stripe.Subscription;

      mockSubscriptionsRetrieve.mockResolvedValueOnce(mockSubscription);

      const result = await service.getSubscription('sub_123');

      expect(mockSubscriptionsRetrieve).toHaveBeenCalledWith('sub_123');
      expect(result).toEqual(mockSubscription);
    });

    it('returns null on error', async () => {
      mockSubscriptionsRetrieve.mockRejectedValueOnce(new Error('Subscription not found'));

      const result = await service.getSubscription('sub_nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('cancelSubscription', () => {
    it('calls subscriptions.update with cancel_at_period_end: true', async () => {
      const mockSubscription = {
        id: 'sub_123',
        status: 'active',
        cancel_at_period_end: true,
      } as unknown as Stripe.Subscription;

      mockSubscriptionsUpdate.mockResolvedValueOnce(mockSubscription);

      const result = await service.cancelSubscription('sub_123');

      expect(mockSubscriptionsUpdate).toHaveBeenCalledWith('sub_123', {
        cancel_at_period_end: true,
      });
      expect(result).toEqual(mockSubscription);
    });
  });

  describe('reactivateSubscription', () => {
    it('calls subscriptions.update with cancel_at_period_end: false', async () => {
      const mockSubscription = {
        id: 'sub_123',
        status: 'active',
        cancel_at_period_end: false,
      } as unknown as Stripe.Subscription;

      mockSubscriptionsUpdate.mockResolvedValueOnce(mockSubscription);

      const result = await service.reactivateSubscription('sub_123');

      expect(mockSubscriptionsUpdate).toHaveBeenCalledWith('sub_123', {
        cancel_at_period_end: false,
      });
      expect(result).toEqual(mockSubscription);
    });
  });

  describe('constructWebhookEvent', () => {
    it('delegates to stripe.webhooks.constructEvent with correct arguments', () => {
      const mockEvent = {
        id: 'evt_123',
        type: 'checkout.session.completed',
      } as unknown as Stripe.Event;

      mockWebhooksConstructEvent.mockReturnValueOnce(mockEvent);

      const payload = Buffer.from('{"test":"payload"}');
      const signature = 'sig_test_abc';

      const result = service.constructWebhookEvent(payload, signature);

      expect(mockWebhooksConstructEvent).toHaveBeenCalledWith(
        payload,
        signature,
        TEST_WEBHOOK_SECRET
      );
      expect(result).toEqual(mockEvent);
    });
  });

  describe('getPlanFromPriceId', () => {
    it('returns "starter" for starter price ID', () => {
      const result = service.getPlanFromPriceId('price_starter');
      expect(result).toBe('starter');
    });

    it('returns "pro" for pro price ID', () => {
      const result = service.getPlanFromPriceId('price_pro');
      expect(result).toBe('pro');
    });

    it('returns "enterprise" for enterprise price ID', () => {
      const result = service.getPlanFromPriceId('price_enterprise');
      expect(result).toBe('enterprise');
    });

    it('returns null for an unknown price ID', () => {
      const result = service.getPlanFromPriceId('price_unknown');
      expect(result).toBeNull();
    });
  });
});
