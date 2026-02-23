import {
  type CentralMessage,
  type DaemonMessage,
  type Result,
  daemonMessageSchema,
  err,
  ok,
} from '@shikigami/types';

/**
 * Parse a raw WebSocket message string into a validated DaemonMessage.
 * Returns err on invalid JSON or schema validation failure.
 */
export function parseDaemonMessage(raw: string): Result<DaemonMessage> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return err('PARSE_ERROR', 'Invalid JSON');
  }

  const result = daemonMessageSchema.safeParse(parsed);
  if (!result.success) {
    return err(
      'VALIDATION_ERROR',
      `Invalid daemon message: ${result.error.issues.map((i) => i.message).join(', ')}`,
    );
  }

  return ok(result.data);
}

/**
 * Serialize a CentralMessage to a JSON string for sending to daemon.
 */
export function serializeCentralMessage(msg: CentralMessage): string {
  return JSON.stringify(msg);
}
