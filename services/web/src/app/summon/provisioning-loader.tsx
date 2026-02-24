'use client';

import posthog from 'posthog-js';
import { useEffect, useRef, useState } from 'react';
import { useApiClient } from '../../lib/api-client';
import { streamSSE } from '../../lib/sse-client';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

interface ProvisioningLoaderProps {
  shikigamiName: string;
  onComplete: (subdomain: string) => void;
  onQueued: () => void;
}

interface StartResponse {
  sessionId: string;
}

interface StatusEvent {
  status:
    | 'claiming'
    | 'dns_creating'
    | 'configuring'
    | 'ready'
    | 'queued'
    | 'failed'
    | 'not_found';
  slug?: string;
  subdomain?: string;
  error?: string;
}

/**
 * Provisioning loader: calls the onboarding API, streams status via SSE,
 * and shows a breathing "Summoning [Name]..." animation.
 */
export function ProvisioningLoader({
  shikigamiName,
  onComplete,
  onQueued,
}: ProvisioningLoaderProps) {
  const { apiFetch, getToken } = useApiClient();
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const started = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally only re-run on retry, not when callbacks change
  useEffect(() => {
    if (started.current && retryCount === 0) return;
    started.current = true;

    let cancelled = false;

    async function run() {
      try {
        setError(null);

        try {
          posthog.capture('provisioning_started');
        } catch {
          // PostHog not initialized
        }

        // Step 1: Start onboarding
        const startRes = await apiFetch<StartResponse>(
          '/api/onboarding/start',
          {
            method: 'POST',
            body: JSON.stringify({ name: shikigamiName }),
          },
        );

        if (!startRes.ok || !startRes.data) {
          setError(startRes.error?.message ?? 'Failed to start provisioning');
          return;
        }

        const { sessionId } = startRes.data;

        // Step 2: Stream status via SSE
        const token = await getToken();
        if (!token) {
          setError('Authentication expired. Please refresh the page.');
          return;
        }

        const sseUrl = `${API_BASE}/api/onboarding/status/${sessionId}`;

        for await (const event of streamSSE<StatusEvent>(sseUrl, token)) {
          if (cancelled) break;

          if (event.status === 'ready' && event.subdomain) {
            try {
              posthog.capture('provisioning_complete', {
                subdomain: event.subdomain,
              });
            } catch {
              // PostHog not initialized
            }
            onComplete(event.subdomain);
            return;
          }

          if (event.status === 'queued') {
            onQueued();
            return;
          }

          if (event.status === 'failed') {
            setError(event.error ?? 'Provisioning failed. Please try again.');
            return;
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Something went wrong. Please try again.',
          );
        }
      }
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  function handleRetry() {
    setRetryCount((c) => c + 1);
  }

  if (error) {
    return (
      <div style={styles.container}>
        <p style={styles.errorText}>{error}</p>
        <button type="button" onClick={handleRetry} style={styles.retryButton}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <p style={styles.loadingText} className="loading-breathe">
        Summoning {shikigamiName}...
      </p>
      <p style={styles.hint}>This usually takes a few seconds</p>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1rem',
    padding: '2rem 0',
    textAlign: 'center' as const,
  },
  loadingText: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.75rem',
    fontWeight: 700,
    color: 'var(--color-text)',
  },
  hint: {
    fontSize: '0.875rem',
    color: 'var(--color-muted)',
  },
  errorText: {
    fontSize: '1rem',
    color: '#c0392b',
    lineHeight: '1.5',
  },
  retryButton: {
    padding: '0.75rem 2rem',
    fontSize: '1rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-bg)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    marginTop: '0.5rem',
  },
};
