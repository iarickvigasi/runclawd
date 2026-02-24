'use client';

import { useEffect, useState } from 'react';

interface SuccessScreenProps {
  shikigamiName: string;
  subdomain: string;
}

/** Brief delay (seconds) before enabling Visit button to allow DNS propagation. */
const DNS_PROPAGATION_DELAY = 3;

/**
 * Success screen after provisioning completes.
 * Shows Shikigami name prominently and a Visit button linking to their subdomain.
 * Visit button is disabled briefly to allow DNS propagation.
 */
export function SuccessScreen({
  shikigamiName,
  subdomain,
}: SuccessScreenProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setReady(true),
      DNS_PROPAGATION_DELAY * 1000,
    );
    return () => clearTimeout(timer);
  }, []);

  return (
    <div style={styles.container}>
      <h1 style={styles.name}>{shikigamiName}</h1>
      <p style={styles.readyText}>is alive</p>

      <div style={styles.buttonWrapper}>
        {ready ? (
          <a
            href={`https://${subdomain}`}
            style={styles.visitButton}
            rel="noopener noreferrer"
          >
            Visit
          </a>
        ) : (
          <button type="button" disabled style={styles.visitButtonDisabled}>
            Preparing your domain...
          </button>
        )}
      </div>

      <p style={styles.subdomain}>{subdomain}</p>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '2rem 0',
    textAlign: 'center' as const,
  },
  name: {
    fontFamily: 'var(--font-serif)',
    fontSize: '3rem',
    fontWeight: 700,
    color: 'var(--color-text)',
    lineHeight: 1.1,
  },
  readyText: {
    fontSize: '1.25rem',
    color: 'var(--color-muted)',
    marginBottom: '1rem',
  },
  buttonWrapper: {
    marginTop: '0.5rem',
  },
  visitButton: {
    display: 'inline-block',
    padding: '1rem 3rem',
    fontSize: '1.125rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-bg)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    textDecoration: 'none',
    cursor: 'pointer',
    transition: 'opacity 0.2s ease',
  },
  visitButtonDisabled: {
    display: 'inline-block',
    padding: '1rem 3rem',
    fontSize: '1rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-border)',
    color: 'var(--color-muted)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: 'not-allowed',
  },
  subdomain: {
    fontSize: '0.875rem',
    color: 'var(--color-muted)',
    marginTop: '0.5rem',
  },
};
