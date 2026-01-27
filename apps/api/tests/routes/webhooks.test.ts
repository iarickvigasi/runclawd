import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

import { webhookRoutes } from '../../src/routes/webhooks.js';

// Mock drizzle
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

vi.mock('../../src/jobs/index.js', () => ({
  getProvisionQueue: vi.fn(() => ({
    add: vi.fn().mockResolvedValue({}),
  })),
}));

describe('Webhook Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = Fastify({ logger: false });

    // Mock database
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    app.decorate('db', mockDb);

    // Mock services
    app.decorate('services', {
      stripe: {
        constructWebhookEvent: vi.fn(),
        getSubscription: vi.fn().mockResolvedValue({
          current_period_start: Date.now() / 1000,
          current_period_end: Date.now() / 1000 + 30 * 24 * 60 * 60,
        }),
      },
      email: {
        sendWelcomeEmail: vi.fn().mockResolvedValue({}),
        sendSubscriptionCanceledEmail: vi.fn().mockResolvedValue({}),
      },
    });

    await app.register(webhookRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /stripe', () => {
    it('returns 400 when signature is missing', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        payload: {},
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBe('Missing signature');
    });

    it('returns 400 when signature verification fails', async () => {
      const services = app.services as {
        stripe: { constructWebhookEvent: ReturnType<typeof vi.fn> };
      };
      services.stripe.constructWebhookEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        headers: {
          'stripe-signature': 'invalid_signature',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBe('Invalid signature');
    });

    it('handles checkout.session.completed event', async () => {
      const mockUser = {
        id: 'user_test123',
        email: 'test@example.com',
        stripeCustomerId: 'cus_test123',
      };

      const services = app.services as {
        stripe: { constructWebhookEvent: ReturnType<typeof vi.fn> };
      };
      services.stripe.constructWebhookEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: {
          object: {
            customer: 'cus_test123',
            subscription: 'sub_test123',
            metadata: { plan: 'starter' },
          },
        },
      });

      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
        returning: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([mockUser]);
      mockDb.returning.mockResolvedValueOnce([
        { id: 'inst_new123', userId: mockUser.id, plan: 'starter' },
      ]);

      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        headers: {
          'stripe-signature': 'valid_signature',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.received).toBe(true);
    });

    it('handles customer.subscription.updated event', async () => {
      const services = app.services as {
        stripe: { constructWebhookEvent: ReturnType<typeof vi.fn> };
      };
      services.stripe.constructWebhookEvent.mockReturnValue({
        type: 'customer.subscription.updated',
        data: {
          object: {
            id: 'sub_test123',
            status: 'active',
            current_period_start: Date.now() / 1000,
            current_period_end: Date.now() / 1000 + 30 * 24 * 60 * 60,
            cancel_at_period_end: false,
          },
        },
      });

      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
        where: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([{ id: 'sub_db123', stripeSubscriptionId: 'sub_test123' }]);
      mockDb.where.mockResolvedValueOnce(undefined);

      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        headers: {
          'stripe-signature': 'valid_signature',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.received).toBe(true);
    });

    it('handles customer.subscription.deleted event', async () => {
      const services = app.services as {
        stripe: { constructWebhookEvent: ReturnType<typeof vi.fn> };
      };
      services.stripe.constructWebhookEvent.mockReturnValue({
        type: 'customer.subscription.deleted',
        data: {
          object: {
            id: 'sub_test123',
          },
        },
      });

      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
        where: ReturnType<typeof vi.fn>;
      };
      // Subscription lookup
      mockDb.limit.mockResolvedValueOnce([
        { id: 'sub_db123', instanceId: 'inst_123', userId: 'user_123' },
      ]);
      // Update subscription
      mockDb.where.mockResolvedValueOnce(undefined);
      // Instance lookup
      mockDb.limit.mockResolvedValueOnce([{ id: 'inst_123', serverId: '456', volumeId: '789' }]);
      // User lookup
      mockDb.limit.mockResolvedValueOnce([{ id: 'user_123', email: 'test@example.com' }]);

      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        headers: {
          'stripe-signature': 'valid_signature',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.received).toBe(true);
    });

    it('handles invoice.payment_failed event', async () => {
      const services = app.services as {
        stripe: { constructWebhookEvent: ReturnType<typeof vi.fn> };
      };
      services.stripe.constructWebhookEvent.mockReturnValue({
        type: 'invoice.payment_failed',
        data: {
          object: {
            customer: 'cus_test123',
          },
        },
      });

      const mockDb = app.db as unknown as {
        limit: ReturnType<typeof vi.fn>;
      };
      mockDb.limit.mockResolvedValueOnce([
        { id: 'user_123', stripeCustomerId: 'cus_test123' },
      ]);

      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        headers: {
          'stripe-signature': 'valid_signature',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(200);
    });

    it('handles unrecognized event types gracefully', async () => {
      const services = app.services as {
        stripe: { constructWebhookEvent: ReturnType<typeof vi.fn> };
      };
      services.stripe.constructWebhookEvent.mockReturnValue({
        type: 'unknown.event.type',
        data: { object: {} },
      });

      const response = await app.inject({
        method: 'POST',
        url: '/stripe',
        headers: {
          'stripe-signature': 'valid_signature',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.received).toBe(true);
    });
  });
});
