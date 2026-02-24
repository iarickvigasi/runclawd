'use client';

import { useAuth } from '@clerk/nextjs';

/**
 * Unified API response envelope.
 * Mirrors @shikigami/types ApiResponse without adding a workspace dependency.
 */
export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

/**
 * Typed API client hook that injects Clerk Bearer tokens.
 * Use for all client-side calls to the Fastify API service.
 */
export function useApiClient(): {
  apiFetch: <T>(path: string, options?: RequestInit) => Promise<ApiResponse<T>>;
  getToken: () => Promise<string | null>;
} {
  const { getToken } = useAuth();

  async function apiFetch<T>(
    path: string,
    options?: RequestInit,
  ): Promise<ApiResponse<T>> {
    const token = await getToken();
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options?.headers,
      },
    });
    return res.json() as Promise<ApiResponse<T>>;
  }

  return { apiFetch, getToken };
}
