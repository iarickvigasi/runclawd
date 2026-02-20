import { createEnvSchema, loadEnv } from '@shikigami/config';
import { z } from 'zod';

const envSchema = createEnvSchema(
  z.object({
    PORT: z.coerce.number().default(4001),
    HETZNER_API_TOKEN: z.string().min(1, 'HETZNER_API_TOKEN is required'),
    DIGITALOCEAN_API_TOKEN: z.string().optional(),
    DEFAULT_PROVIDER: z.enum(['hetzner', 'digitalocean']).default('hetzner'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
      .default('info'),
    AUTH_SECRET: z.string().min(1, 'AUTH_SECRET is required for internal auth'),
  }),
);

export type Env = z.infer<typeof envSchema>;

export function loadConfig(): Env {
  return loadEnv(envSchema);
}
