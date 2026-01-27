import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { HetznerService } from '../services/hetzner.service.js';
import { TailscaleService } from '../services/tailscale.service.js';
import { TerminalService } from '../services/terminal.service.js';
import { StripeService } from '../services/stripe.service.js';
import { EmailService } from '../services/email.service.js';

export interface Services {
  hetzner: HetznerService;
  tailscale: TailscaleService;
  terminal: TerminalService;
  stripe: StripeService;
  email: EmailService;
}

declare module 'fastify' {
  interface FastifyInstance {
    services: Services;
  }
}

const servicesPluginAsync: FastifyPluginAsync = async (fastify) => {
  const services: Services = {
    hetzner: new HetznerService({
      apiToken: process.env.HETZNER_API_TOKEN || '',
      imageId: process.env.HETZNER_IMAGE_ID || 'ubuntu-24.04',
    }),
    tailscale: new TailscaleService({
      apiKey: process.env.TAILSCALE_API_KEY || '',
      tailnet: process.env.TAILSCALE_TAILNET || '',
    }),
    terminal: new TerminalService(fastify.log),
    stripe: new StripeService({
      secretKey: process.env.STRIPE_SECRET_KEY || '',
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    }),
    email: new EmailService({
      apiKey: process.env.RESEND_API_KEY || '',
      fromEmail: process.env.FROM_EMAIL || 'noreply@clawdbot.com',
    }),
  };

  fastify.decorate('services', services);

  fastify.log.info('Services initialized');
};

export const servicesPlugin = fp(servicesPluginAsync, {
  name: 'services',
});
