import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

// Load production config from /etc/shikigami/daemon.env (cloud-init writes this)
loadDotenv({ path: '/etc/shikigami/daemon.env' });

// Also support standard .env for local development (won't override existing vars)
loadDotenv();

const envSchema = z.object({
  CENTRAL_API_URL: z.string().min(1, 'CENTRAL_API_URL is required'),
  DAEMON_TOKEN: z.string().min(1, 'DAEMON_TOKEN is required'),
  SERVER_ID: z.string().min(1, 'SERVER_ID is required'),
  CONFIGURED_DOMAIN: z.string().optional(),
  HEARTBEAT_INTERVAL_MS: z.coerce.number().positive().default(30000),
  ASK_ENDPOINT_PORT: z.coerce.number().positive().default(18790),
  LOG_LEVEL: z.string().default('info'),
});

export type DaemonEnv = z.infer<typeof envSchema>;

/**
 * Parse and validate environment variables.
 * Fails fast if required vars are missing.
 */
export function loadEnv(): DaemonEnv {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid daemon environment:\n${formatted}`);
  }
  return result.data;
}
