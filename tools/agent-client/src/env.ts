import { z } from 'zod';
import { createEnvSchema, loadEnv } from '@shikigami/config';

const envSchema = createEnvSchema(
  z.object({
    PORT: z.coerce.number().default(4003),
    OPENCLAW_IMAGE_TAG: z
      .string()
      .min(1, 'OPENCLAW_IMAGE_TAG is required')
      .refine((val) => val !== 'latest', {
        message:
          'OPENCLAW_IMAGE_TAG must be a specific version tag, never "latest"',
      }),
    HEALTH_TIMEOUT_MS: z.coerce.number().default(10000),
    LOG_LEVEL: z.string().default('info'),
    INTERNAL_AUTH_SECRET: z
      .string()
      .min(1, 'INTERNAL_AUTH_SECRET is required'),
  }),
);

export type Env = z.infer<typeof envSchema>;

export function loadConfig(): Env {
  return loadEnv(envSchema);
}
