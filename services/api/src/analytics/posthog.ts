import { PostHog } from 'posthog-node';

let client: PostHog | null = null;

/**
 * Get or create a PostHog server-side client singleton.
 * Returns null if no API key is provided (analytics disabled).
 */
export function getPostHog(
  apiKey: string | undefined,
  host?: string,
): PostHog | null {
  if (!apiKey) {
    return null;
  }

  if (!client) {
    client = new PostHog(apiKey, {
      host: host ?? 'https://us.i.posthog.com',
    });
  }
  return client;
}

/**
 * Onboarding funnel event names for server-side analytics.
 */
export const EVENTS = {
  ONBOARDING_STARTED: 'onboarding_started',
  NAME_ENTERED: 'name_entered',
  AUTH_COMPLETED: 'auth_completed',
  PROVISIONING_STARTED: 'provisioning_started',
  PROVISIONING_COMPLETE: 'provisioning_complete',
  PROVISIONING_QUEUED: 'provisioning_queued',
  PROVISIONING_FAILED: 'provisioning_failed',
  SUBDOMAIN_VISITED: 'subdomain_visited',
} as const;

/**
 * Reset the cached PostHog client (for testing).
 */
export function resetPostHogClient(): void {
  client = null;
}
