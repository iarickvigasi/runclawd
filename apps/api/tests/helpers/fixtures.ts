import type { Instance, User, Subscription } from '@clawdbot/types';

// User fixtures
export function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user_test123',
    email: 'test@example.com',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// Instance fixtures
export function createMockInstance(overrides: Partial<Instance> = {}): Instance {
  return {
    id: 'inst_test123',
    userId: 'user_test123',
    name: 'test-instance',
    status: 'running',
    planId: 'starter',
    hetznerServerId: 'hetzner_123',
    tailscaleIp: '100.64.0.1',
    region: 'fsn1',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// Subscription fixtures
export function createMockSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub_test123',
    userId: 'user_test123',
    stripeSubscriptionId: 'sub_stripe123',
    stripeCustomerId: 'cus_stripe123',
    status: 'active',
    planId: 'starter',
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// API response fixtures
export const mockHetznerServer = {
  id: 123456,
  name: 'clawdbot-user_test123',
  status: 'running',
  public_net: {
    ipv4: { ip: '1.2.3.4' },
    ipv6: { ip: '2001:db8::1' },
  },
  server_type: { name: 'cx22' },
  datacenter: { name: 'fsn1-dc14' },
  created: '2024-01-01T00:00:00+00:00',
};

export const mockStripeCheckoutSession = {
  id: 'cs_test123',
  url: 'https://checkout.stripe.com/pay/cs_test123',
  mode: 'subscription',
  status: 'open',
};

export const mockStripeSubscription = {
  id: 'sub_test123',
  customer: 'cus_test123',
  status: 'active',
  items: {
    data: [
      {
        id: 'si_test123',
        price: {
          id: 'price_test123',
          product: 'prod_test123',
        },
      },
    ],
  },
  current_period_start: Math.floor(Date.now() / 1000),
  current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
};

// Helper to create a mock Fastify request
export function createMockRequest(overrides: Record<string, unknown> = {}) {
  return {
    user: createMockUser(),
    params: {},
    query: {},
    body: {},
    headers: {},
    log: {
      info: () => {},
      error: () => {},
      warn: () => {},
      debug: () => {},
    },
    ...overrides,
  };
}

// Helper to create a mock Fastify reply
export function createMockReply() {
  const reply = {
    status: (code: number) => {
      reply.statusCode = code;
      return reply;
    },
    send: (data: unknown) => {
      reply.sentData = data;
      return reply;
    },
    statusCode: 200,
    sentData: null as unknown,
  };
  return reply;
}
