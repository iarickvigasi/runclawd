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
  }),
);

export type Env = z.infer<typeof envSchema>;

export function loadApiEnv(env?: Record<string, string | undefined>): Env {
  return loadEnv(envSchema, env);
}
