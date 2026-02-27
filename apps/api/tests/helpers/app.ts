import Fastify, { type FastifyInstance } from 'fastify';
import { vi } from 'vitest';

import type { HetznerService } from '../../src/services/hetzner.service.js';
import type { StripeService } from '../../src/services/stripe.service.js';
import type { EmailService } from '../../src/services/email.service.js';

// Mock services
export function createMockHetznerService(): Partial<HetznerService> {
  return {
    createServer: vi.fn(),
    getServer: vi.fn(),
    deleteServer: vi.fn(),
    powerOnServer: vi.fn(),
    powerOffServer: vi.fn(),
    rebootServer: vi.fn(),
    createVolume: vi.fn(),
    getVolume: vi.fn(),
    deleteVolume: vi.fn(),
    detachVolume: vi.fn(),
    getServerMetrics: vi.fn(),
    createSshKey: vi.fn(),
    deleteSshKey: vi.fn(),
  };
}

export function createMockStripeService(): Partial<StripeService> {
  return {
    createCheckoutSession: vi.fn(),
    createPortalSession: vi.fn(),
    constructWebhookEvent: vi.fn(),
  };
}

export function createMockEmailService(): Partial<EmailService> {
  return {
    sendWelcomeEmail: vi.fn(),
    sendInstanceReadyEmail: vi.fn(),
    sendInstanceErrorEmail: vi.fn(),
    sendSubscriptionCanceledEmail: vi.fn(),
  };
}

// Build test app
export async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
  });

  // Decorate with mock services
  app.decorate('hetznerService', createMockHetznerService());
  app.decorate('stripeService', createMockStripeService());
  app.decorate('emailService', createMockEmailService());

  // Mock database
  app.decorate('db', {
    query: vi.fn(),
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    execute: vi.fn().mockResolvedValue([{ result: 1 }]),
  });

  // Mock Redis
  app.decorate('redis', {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    ping: vi.fn().mockResolvedValue('PONG'),
    quit: vi.fn().mockResolvedValue(undefined),
  });

  // Mock job queues
  app.decorate('provisionQueue', { add: vi.fn() });
  app.decorate('deprovisionQueue', { add: vi.fn() });

  return app;
}
