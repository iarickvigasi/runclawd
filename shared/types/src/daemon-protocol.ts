import { z } from 'zod';

/**
 * System metrics collected from the VPS.
 * Reported via heartbeat messages to the central API.
 */
export interface SystemMetrics {
  cpuPercent: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  uptimeSeconds: number;
}

/**
 * Status of a systemd service running on the VPS.
 */
export type ServiceStatus = 'running' | 'stopped' | 'failed' | 'unknown';

/**
 * Messages sent FROM the VPS daemon TO the central API.
 * Discriminated union on the `type` field.
 */
export type DaemonMessage =
  | { type: 'register'; serverId: string; token: string }
  | { type: 'heartbeat'; metrics: SystemMetrics }
  | {
      type: 'status';
      openclaw: ServiceStatus;
      caddy: ServiceStatus;
      webApp: ServiceStatus;
    }
  | {
      type: 'command_result';
      commandId: string;
      ok: boolean;
      data?: unknown;
      error?: string;
    };

/**
 * Configuration payload for the configure command.
 * Original fields (domain, shikigamiName, subdomain, userId) are preserved.
 * New optional fields support OpenClaw configuration at VPS assignment time.
 */
export interface ConfigurePayload {
  /** Existing fields -- backward compatible */
  domain?: string;
  shikigamiName?: string;
  subdomain?: string;
  userId?: string;

  /** Full openclaw.json configuration object */
  openclawConfig?: Record<string, unknown>;

  /** SOUL.md persona content (plaintext markdown) */
  soulMd?: string;

  /** BOOTSTRAP.md onboarding script content (plaintext markdown) */
  bootstrapMd?: string;

  /** USER.md empty scaffold for agent to populate during onboarding */
  userMd?: string;

  /** LLM API keys to write to /etc/shikigami/openclaw.env */
  llmKeys?: Record<string, string>;

  /** Allow additional fields for forward compatibility */
  [key: string]: unknown;
}

/**
 * Messages sent FROM the central API TO the VPS daemon.
 * Discriminated union on the `type` field.
 */
export type CentralMessage =
  | { type: 'configure'; commandId: string; config: ConfigurePayload }
  | { type: 'update'; commandId: string; packages: string[] }
  | { type: 'health_check'; commandId: string }
  | { type: 'update_ssh_keys'; commandId: string; keys: string[] }
  | { type: 'shutdown'; commandId: string; reason: string };

/**
 * Zod schema for SystemMetrics validation.
 */
const systemMetricsSchema = z.object({
  cpuPercent: z.number().min(0),
  memoryUsedMb: z.number().min(0),
  memoryTotalMb: z.number().min(0),
  diskUsedGb: z.number().min(0),
  diskTotalGb: z.number().min(0),
  uptimeSeconds: z.number().min(0),
});

/**
 * Zod schema for ServiceStatus validation.
 */
const serviceStatusSchema = z.enum(['running', 'stopped', 'failed', 'unknown']);

/**
 * Zod schema for DaemonMessage (messages from daemon to central).
 * Validates the discriminated union on `type`.
 */
export const daemonMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('register'),
    serverId: z.string(),
    token: z.string(),
  }),
  z.object({
    type: z.literal('heartbeat'),
    metrics: systemMetricsSchema,
  }),
  z.object({
    type: z.literal('status'),
    openclaw: serviceStatusSchema,
    caddy: serviceStatusSchema,
    webApp: serviceStatusSchema,
  }),
  z.object({
    type: z.literal('command_result'),
    commandId: z.string(),
    ok: z.boolean(),
    data: z.unknown().optional(),
    error: z.string().optional(),
  }),
]);

/**
 * Zod schema for CentralMessage (messages from central to daemon).
 * Validates the discriminated union on `type`.
 */
/**
 * Zod schema for ConfigurePayload.
 * Validates known fields explicitly while allowing additional unknown fields via passthrough.
 */
export const configurePayloadSchema = z
  .object({
    domain: z.string().optional(),
    shikigamiName: z.string().optional(),
    subdomain: z.string().optional(),
    userId: z.string().optional(),
    openclawConfig: z.record(z.unknown()).optional(),
    soulMd: z.string().optional(),
    bootstrapMd: z.string().optional(),
    userMd: z.string().optional(),
    llmKeys: z.record(z.string()).optional(),
  })
  .passthrough();

export const centralMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('configure'),
    commandId: z.string(),
    config: configurePayloadSchema,
  }),
  z.object({
    type: z.literal('update'),
    commandId: z.string(),
    packages: z.array(z.string()),
  }),
  z.object({
    type: z.literal('health_check'),
    commandId: z.string(),
  }),
  z.object({
    type: z.literal('update_ssh_keys'),
    commandId: z.string(),
    keys: z.array(z.string()),
  }),
  z.object({
    type: z.literal('shutdown'),
    commandId: z.string(),
    reason: z.string(),
  }),
]);
