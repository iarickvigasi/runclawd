import Fastify, { type FastifyInstance } from 'fastify';
import { vi } from 'vitest';

import type { HetznerService } from '../../src/services/hetzner.service.js';
import type { StripeService } from '../../src/services/stripe.service.js';
import type { TailscaleService } from '../../src/services/tailscale.service.js';
import type { TerminalService } from '../../src/services/terminal.service.js';
import type { EmailService } from '../../src/services/email.service.js';

// Mock services
export function createMockHetznerService(): Partial<HetznerService> {
  return {
    createServer: vi.fn(),
    deleteServer: vi.fn(),
    getServer: vi.fn(),
    powerOnServer: vi.fn(),
    powerOffServer: vi.fn(),
    rebootServer: vi.fn(),
  };
}

export function createMockStripeService(): Partial<StripeService> {
  return {
    createCheckoutSession: vi.fn(),
    createPortalSession: vi.fn(),
    constructWebhookEvent: vi.fn(),
  };
}

export function createMockTailscaleService(): Partial<TailscaleService> {
  return {
    getDevice: vi.fn(),
    deleteDevice: vi.fn(),
    getDeviceRoutes: vi.fn(),
  };
}

export function createMockTerminalService(): Partial<TerminalService> {
  return {
    createConnection: vi.fn(),
    closeConnection: vi.fn(),
    closeAllConnectionsForInstance: vi.fn(),
    getActiveConnections: vi.fn().mockReturnValue(0),
    isConnected: vi.fn().mockReturnValue(false),
    shutdown: vi.fn(),
  };
}

export function createMockEmailService(): Partial<EmailService> {
  return {
    sendWelcomeEmail: vi.fn(),
    sendInstanceReadyEmail: vi.fn(),
    sendSubscriptionEmail: vi.fn(),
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
  app.decorate('tailscaleService', createMockTailscaleService());
  app.decorate('terminalService', createMockTerminalService());
  app.decorate('emailService', createMockEmailService());

  // Mock database
  app.decorate('db', {
    query: vi.fn(),
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  });

  // Mock Redis
  app.decorate('redis', {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  });

  // Mock job queues
  app.decorate('provisionQueue', { add: vi.fn() });
  app.decorate('deprovisionQueue', { add: vi.fn() });

  return app;
}
