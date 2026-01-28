import { vi, beforeAll, afterAll, afterEach } from 'vitest';

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgres://test:test@localhost:6432/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.CLERK_SECRET_KEY = 'sk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
process.env.STRIPE_SECRET_KEY = 'sk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_xxxxxxxxxxxxxxxxxxxxxxx';
process.env.HETZNER_API_TOKEN = 'test_hetzner_token';
process.env.TAILSCALE_API_KEY = 'test_tailscale_key';
process.env.TAILSCALE_TAILNET = 'test.tailnet.ts.net';
process.env.RESEND_API_KEY = 're_test_xxxxxxxxxxxxxxxxxxxxx';

// Global mocks
vi.mock('ioredis', () => {
  const Redis = vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    quit: vi.fn(),
    on: vi.fn(),
  }));
  return { default: Redis, Redis };
});

// Mock BullMQ
vi.mock('bullmq', () => ({
  Queue: vi.fn(() => ({
    add: vi.fn(),
    close: vi.fn(),
  })),
  Worker: vi.fn(() => ({
    on: vi.fn(),
    close: vi.fn(),
  })),
}));

beforeAll(() => {
  // Setup before all tests
});

afterEach(() => {
  vi.clearAllMocks();
});

afterAll(() => {
  // Cleanup after all tests
});
