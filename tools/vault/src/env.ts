import { z } from 'zod';
import { createEnvSchema, loadEnv } from '@shikigami/config';

const envSchema = createEnvSchema(
  z.object({
    PORT: z.coerce.number().default(4002),
    DATABASE_URL: z.string(),
    VAULT_MASTER_KEY: z.string(),
    LOG_LEVEL: z.string().default('info'),
    INTERNAL_AUTH_SECRET: z.string(),
  }),
);

export type Env = z.infer<typeof envSchema>;

export function loadVaultEnv(
  env?: Record<string, string | undefined>,
): Env {
  return loadEnv(envSchema, env);
}
