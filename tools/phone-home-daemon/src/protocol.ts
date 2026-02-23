import type {
  CentralMessage,
  DaemonMessage,
  Result,
} from '@shikigami/types';
import {
  centralMessageSchema,
  daemonMessageSchema,
  err,
  ok,
} from '@shikigami/types';

/**
 * Parse a raw WebSocket message string into a validated DaemonMessage.
 * Returns a Result instead of throwing.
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
      result.error.issues.map((i) => i.message).join('; '),
    );
  }

  return ok(result.data as DaemonMessage);
}

/**
 * Parse a raw WebSocket message string into a validated CentralMessage.
 * Returns a Result instead of throwing.
 */
export function parseCentralMessage(raw: string): Result<CentralMessage> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return err('PARSE_ERROR', 'Invalid JSON');
  }

  const result = centralMessageSchema.safeParse(parsed);
  if (!result.success) {
    return err(
      'VALIDATION_ERROR',
      result.error.issues.map((i) => i.message).join('; '),
    );
  }

  return ok(result.data as CentralMessage);
}

/**
 * Serialize a DaemonMessage to a JSON string for sending over WebSocket.
 */
export function serializeDaemonMessage(msg: DaemonMessage): string {
  return JSON.stringify(msg);
}
