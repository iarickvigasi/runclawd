import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

vi.mock('../../src/services/hetzner.service.js', () => ({
  HetznerService: vi.fn(),
}));
vi.mock('../../src/services/tailscale.service.js', () => ({
  TailscaleService: vi.fn(),
}));
vi.mock('../../src/services/terminal.service.js', () => ({
  TerminalService: vi.fn(),
}));
vi.mock('../../src/services/stripe.service.js', () => ({
  StripeService: vi.fn(),
}));
vi.mock('../../src/services/email.service.js', () => ({
  EmailService: vi.fn(),
}));

import { servicesPlugin } from '../../src/plugins/services.js';
import { HetznerService } from '../../src/services/hetzner.service.js';
import { TailscaleService } from '../../src/services/tailscale.service.js';
import { TerminalService } from '../../src/services/terminal.service.js';
import { StripeService } from '../../src/services/stripe.service.js';
import { EmailService } from '../../src/services/email.service.js';

describe('Services Plugin', () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = Fastify({ logger: false });
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  it('decorates app with services object', async () => {
    await app.register(servicesPlugin);
    await app.ready();

    expect(app.services).toBeDefined();
  });

  it('creates all 5 service instances', async () => {
    await app.register(servicesPlugin);
    await app.ready();

    expect(app.services.hetzner).toBeDefined();
    expect(app.services.tailscale).toBeDefined();
    expect(app.services.terminal).toBeDefined();
    expect(app.services.stripe).toBeDefined();
    expect(app.services.email).toBeDefined();
  });

  it('constructs services with correct env vars', async () => {
    await app.register(servicesPlugin);
    await app.ready();

    expect(HetznerService).toHaveBeenCalledWith({
      apiToken: process.env.HETZNER_API_TOKEN || '',
      imageId: process.env.HETZNER_IMAGE_ID || 'ubuntu-24.04',
    });

    expect(TailscaleService).toHaveBeenCalledWith({
      apiKey: process.env.TAILSCALE_API_KEY || '',
      tailnet: process.env.TAILSCALE_TAILNET || '',
    });

    expect(TerminalService).toHaveBeenCalledWith(app.log);

    expect(StripeService).toHaveBeenCalledWith({
      secretKey: process.env.STRIPE_SECRET_KEY || '',
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    });

    expect(EmailService).toHaveBeenCalledWith({
      apiKey: process.env.RESEND_API_KEY || '',
      fromEmail: process.env.FROM_EMAIL || 'noreply@clawdbot.com',
    });
  });
});
