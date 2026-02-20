/**
 * Discriminated union for typed error handling.
 * All functions return Result<T> instead of throwing exceptions.
 */
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

/**
 * Create a successful Result containing the given data.
 */
export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

/**
 * Create a failed Result containing an error code and message.
 */
export function err<T = never>(code: string, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}
