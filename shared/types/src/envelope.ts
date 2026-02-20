/**
 * Unified HTTP response envelope for all tool APIs.
 * Every HTTP response from every tool uses this format.
 */
export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Create a successful API response envelope.
 */
export function successResponse<T>(data: T): ApiResponse<T> {
  return { ok: true, data };
}

/**
 * Create an error API response envelope.
 */
export function errorResponse(
  code: string,
  message: string,
): ApiResponse<never> {
  return { ok: false, error: { code, message } };
}
