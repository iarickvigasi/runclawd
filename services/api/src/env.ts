import { createEnvSchema, loadEnv } from '@shikigami/config';
import { z } from 'zod';

const envSchema = createEnvSchema(
  z.object({
    PORT: z.coerce.number().default(4010),
    DATABASE_URL: z.string(),
    CLERK_PUBLISHABLE_KEY: z.string(),
    CLERK_SECRET_KEY: z.string(),
    CLERK_WEBHOOK_SIGNING_SECRET: z.string(),
    INTERNAL_AUTH_SECRET: z.string(),
    LOG_LEVEL: z.string().default('info'),
    PROVISIONER_URL: z.string(),
    PROVISIONER_AUTH_SECRET: z.string(),
    POOL_TARGET_SIZE: z.coerce.number().default(3),
    POOL_SNAPSHOT_ID: z.string().optional(),
    POOL_REGION: z.string().default('hel1'),
    POOL_SSH_KEY_IDS: z.string().default(''),
    ALERT_WEBHOOK_URL: z.string().optional(),

    // Onboarding: Cloudflare DNS record creation
    CLOUDFLARE_API_TOKEN: z.string().optional(),
    CLOUDFLARE_ZONE_ID: z.string().optional(),
    BASE_DOMAIN: z.string().optional(),

    // Onboarding: Resend transactional email
    RESEND_API_KEY: z.string().optional(),
    RESEND_FROM_EMAIL: z.string().default('Shikigami <noreply@shikigami.dev>'),

    // Onboarding: PostHog server-side analytics
    POSTHOG_API_KEY: z.string().optional(),
    POSTHOG_HOST: z.string().default('https://us.i.posthog.com'),

    // Onboarding: Web service URL for CORS
    WEB_URL: z.string().optional(),

    // Onboarding: LLM API keys pushed to VPS /etc/shikigami/openclaw.env
    ANTHROPIC_API_KEY: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
  }),
);

export type Env = z.infer<typeof envSchema>;

export function loadApiEnv(env?: Record<string, string | undefined>): Env {
  return loadEnv(envSchema, env);
}
