import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

import { billingRoutes } from '../../src/routes/billing.js';
import { createMockSubscription } from '../helpers/fixtures.js';

// Mock drizzle
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

describe('Billing Routes', () => {
  let app: FastifyInstance;
  const defaultUser = {
    id: 'user_test123',
    email: 'test@example.com',
    stripeCustomerId: 'cus_test123',
  };

  // Mutable reference so tests can override the user
  let currentUser: typeof defaultUser;

  beforeEach(async () => {
    currentUser = { ...defaultUser };
    app = Fastify({ logger: false });

    // Mock database
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    app.decorate('db', mockDb);

    // Mock Stripe service
    app.decorate('services', {
      stripe: {
        createCustomer: vi.fn().mockResolvedValue({ id: 'cus_new123' }),
        createCheckoutSession: vi.fn().mockResolvedValue({
          url: 'https://checkout.stripe.com/session123',
          id: 'cs_test123',
        }),
        createBillingPortalSession: vi.fn().mockResolvedValue({
          url: 'https://billing.stripe.com/session123',
        }),
      },
    });

    // Mock authenticate hook — reads currentUser at call time
    app.decorate('authenticate', async (request: { user: typeof defaultUser }) => {
      request.user = currentUser;
    });

    await app.register(billingRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /checkout', () => {
    it('creates checkout session for user with Stripe customer', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/checkout',
        payload: {
          plan: 'starter',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.url).toBeDefined();
      expect(body.data.sessionId).toBeDefined();
    });

    it('creates Stripe customer if user does not have one', async () => {
      currentUser = { ...defaultUser, stripeCustomerId: undefined as any };

      const response = await app.inject({
        method: 'POST',
        url: '/checkout',
        payload: {
          plan: 'pro',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        },
      });

      expect(response.statusCode).toBe(200);
      const services = app.services as any;
      expect(services.stripe.createCustomer).toHaveBeenCalled();
    });

    it('rejects invalid plan', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/checkout',
        payload: {
          plan: 'invalid',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        },
      });

      // ZodError doesn't set statusCode, Fastify defaults to 500
      expect(response.statusCode).toBe(500);
    });

    it('rejects invalid URLs', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/checkout',
        payload: {
          plan: 'starter',
          successUrl: 'not-a-url',
          cancelUrl: 'https://example.com/cancel',
        },
      });

      // ZodError doesn't set statusCode, Fastify defaults to 500
      expect(response.statusCode).toBe(500);
    });
  });

  describe('POST /portal', () => {
    it('creates billing portal session', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/portal',
        payload: {
          returnUrl: 'https://example.com/dashboard',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.url).toBeDefined();
    });

    it('rejects user without Stripe customer', async () => {
      currentUser = { ...defaultUser, stripeCustomerId: undefined as any };

      const response = await app.inject({
        method: 'POST',
        url: '/portal',
        payload: {
          returnUrl: 'https://example.com/dashboard',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /subscriptions', () => {
    it('returns user subscriptions', async () => {
      const mockSubscriptions = [createMockSubscription()];
      const mockDb = app.db as unknown as { where: ReturnType<typeof vi.fn> };
      mockDb.where.mockResolvedValueOnce(mockSubscriptions);

      const response = await app.inject({
        method: 'GET',
        url: '/subscriptions',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
    });
  });

  describe('GET /overview', () => {
    it('returns billing overview', async () => {
      const mockDb = app.db as unknown as { where: ReturnType<typeof vi.fn> };
      mockDb.where.mockResolvedValueOnce([createMockSubscription()]);
      mockDb.where.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/overview',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.hasStripeAccount).toBe(true);
      expect(body.data.activeSubscriptions).toBeDefined();
      expect(body.data.totalInstances).toBeDefined();
    });

    it('returns hasStripeAccount false when user has no Stripe account', async () => {
      currentUser = { ...defaultUser, stripeCustomerId: undefined as any };

      const mockDb = app.db as unknown as { where: ReturnType<typeof vi.fn> };
      mockDb.where.mockResolvedValueOnce([]);
      mockDb.where.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/overview',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.hasStripeAccount).toBe(false);
      expect(body.data.activeSubscriptions).toBe(0);
    });

    it('returns zero active subscriptions when all are canceled', async () => {
      const mockDb = app.db as unknown as { where: ReturnType<typeof vi.fn> };
      mockDb.where.mockResolvedValueOnce([
        createMockSubscription({ status: 'canceled' }),
      ]);
      mockDb.where.mockResolvedValueOnce([]);

      const response = await app.inject({
        method: 'GET',
        url: '/overview',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.activeSubscriptions).toBe(0);
    });
  });

  describe('POST /checkout error handling', () => {
    it('propagates Stripe service errors', async () => {
      const services = app.services as unknown as {
        stripe: { createCheckoutSession: ReturnType<typeof vi.fn> };
      };
      services.stripe.createCheckoutSession.mockRejectedValueOnce(
        new Error('Stripe API error')
      );

      const response = await app.inject({
        method: 'POST',
        url: '/checkout',
        payload: {
          plan: 'starter',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        },
      });

      expect(response.statusCode).toBe(500);
    });
  });
});
