'use client';

import { UserButton, useAuth } from '@clerk/nextjs';
import { useEffect, useState } from 'react';
import { type ApiResponse, useApiClient } from '../../lib/api-client';

interface ShikigamiData {
  id: string;
  name: string;
  subdomain: string;
  status: string;
  vpsId: string | null;
}

export default function DashboardPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { apiFetch } = useApiClient();
  const [shikigamiData, setShikigamiData] = useState<ShikigamiData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only fetch on auth state changes
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    apiFetch<ShikigamiData>('/api/users/me/shikigami')
      .then((res: ApiResponse<ShikigamiData>) => {
        if (res.ok && res.data) {
          setShikigamiData(res.data);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [isLoaded, isSignedIn]);

  if (!isLoaded || loading) {
    return (
      <main style={styles.container}>
        <p style={styles.loadingText} className="loading-breathe">
          Loading...
        </p>
      </main>
    );
  }

  if (!isSignedIn) {
    // Middleware should handle this, but fallback just in case
    if (typeof window !== 'undefined') {
      window.location.href = '/unauthorized';
    }
    return null;
  }

  // No Shikigami yet -- show CTA to create one
  if (!shikigamiData) {
    return (
      <main style={styles.container}>
        <div style={styles.card}>
          <div style={styles.header}>
            <h1 style={styles.heading}>Dashboard</h1>
            <UserButton afterSignOutUrl="/" />
          </div>
          <div style={styles.emptyState}>
            <h2 style={styles.emptyHeading}>No Shikigami yet</h2>
            <p style={styles.emptyText}>
              Create your own personal AI agent that lives on its own server.
            </p>
            <a href="/summon" style={styles.ctaButton}>
              Create your Shikigami
            </a>
          </div>
        </div>
      </main>
    );
  }

  // Determine display status
  const isOnline = shikigamiData.status === 'ready';
  const subdomainUrl = `https://${shikigamiData.subdomain}`;

  return (
    <main style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <h1 style={styles.heading}>Dashboard</h1>
          <UserButton afterSignOutUrl="/" />
        </div>

        <div style={styles.statusCard}>
          <div style={styles.nameRow}>
            <h2 style={styles.shikigamiName}>{shikigamiData.name}</h2>
            <span
              style={{
                ...styles.statusBadge,
                backgroundColor: isOnline ? '#e8f5e8' : '#fce8e8',
                color: isOnline ? '#2d7a2d' : '#7a2d2d',
              }}
            >
              <span
                style={{
                  ...styles.statusDot,
                  backgroundColor: isOnline ? '#2d7a2d' : '#7a2d2d',
                }}
              />
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <a
            href={subdomainUrl}
            style={styles.subdomainLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            {shikigamiData.subdomain}
          </a>

          {!isOnline && (
            <p style={styles.offlineHint}>
              Your Shikigami is temporarily unavailable. We are looking into it.
            </p>
          )}

          <div style={styles.actions}>
            <a
              href={subdomainUrl}
              style={styles.visitButton}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '2rem 1rem',
    minHeight: '100vh',
  },
  card: {
    width: '100%',
    maxWidth: '600px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '2rem',
  },
  heading: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.75rem',
    fontWeight: 700,
  },
  loadingText: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.25rem',
    color: 'var(--color-muted)',
    textAlign: 'center' as const,
    marginTop: '4rem',
  },
  statusCard: {
    backgroundColor: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    padding: '2rem',
  },
  nameRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.75rem',
  },
  shikigamiName: {
    fontFamily: 'var(--font-serif)',
    fontSize: '2rem',
    fontWeight: 700,
    color: 'var(--color-text)',
  },
  statusBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    padding: '0.25rem 0.75rem',
    borderRadius: '999px',
    fontSize: '0.8125rem',
    fontWeight: 600,
  },
  statusDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    display: 'inline-block',
  },
  subdomainLink: {
    fontSize: '0.9375rem',
    color: 'var(--color-muted)',
    textDecoration: 'none',
  },
  offlineHint: {
    fontSize: '0.875rem',
    color: 'var(--color-muted)',
    marginTop: '1rem',
    lineHeight: '1.5',
  },
  actions: {
    marginTop: '1.5rem',
    display: 'flex',
    gap: '0.75rem',
  },
  visitButton: {
    display: 'inline-block',
    padding: '0.75rem 2rem',
    fontSize: '1rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-bg)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    textDecoration: 'none',
    cursor: 'pointer',
    transition: 'opacity 0.2s ease',
  },
  emptyState: {
    textAlign: 'center' as const,
    padding: '3rem 1rem',
    backgroundColor: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
  },
  emptyHeading: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.5rem',
    fontWeight: 700,
    marginBottom: '0.75rem',
  },
  emptyText: {
    fontSize: '1rem',
    color: 'var(--color-muted)',
    lineHeight: '1.6',
    marginBottom: '1.5rem',
  },
  ctaButton: {
    display: 'inline-block',
    padding: '0.875rem 2.5rem',
    fontSize: '1rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-bg)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    textDecoration: 'none',
    cursor: 'pointer',
  },
};
