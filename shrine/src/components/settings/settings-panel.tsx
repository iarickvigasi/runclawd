'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import Link from 'next/link';

const styles = {
  wrapper: {
    minHeight: '100dvh',
    backgroundColor: 'var(--color-bg)',
    color: 'var(--color-text)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1rem 1.5rem',
    borderBottom: '1px solid var(--color-border)',
  },
  backLink: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    color: 'var(--color-text-secondary)',
    transition: 'background-color 0.15s ease',
    textDecoration: 'none',
  },
  headerTitle: {
    fontSize: '1.125rem',
    fontWeight: 600,
  },
  content: {
    maxWidth: '640px',
    margin: '0 auto',
    padding: '2rem 1.5rem',
  },
  section: {
    marginBottom: '2rem',
  },
  sectionTitle: {
    fontSize: '0.8125rem',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    color: 'var(--color-text-secondary)',
    marginBottom: '0.75rem',
  },
  card: {
    backgroundColor: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: '12px',
    overflow: 'hidden',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.875rem 1rem',
    borderBottom: '1px solid var(--color-border)',
  },
  rowLast: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.875rem 1rem',
  },
  rowLabel: {
    fontSize: '0.9375rem',
    color: 'var(--color-text)',
  },
  rowValue: {
    fontSize: '0.875rem',
    color: 'var(--color-text-secondary)',
  },
  themeButtons: {
    display: 'flex',
    gap: '0.5rem',
  },
  themeButton: {
    padding: '0.375rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.8125rem',
    border: '1px solid var(--color-border)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
  },
  themeButtonActive: {
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-accent-text)',
    borderColor: 'var(--color-accent)',
  },
};

function ArrowLeftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M19 12H5m0 0l7 7m-7-7l7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SettingsPanel() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  const themeOptions = ['light', 'dark', 'system'] as const;

  return (
    <div style={styles.wrapper}>
      <div style={styles.header}>
        <Link href="/" style={styles.backLink} className="settings-back-btn" aria-label="Back to chat">
          <ArrowLeftIcon />
        </Link>
        <h1 style={styles.headerTitle}>Settings</h1>
      </div>
      <div style={styles.content}>
        {/* Appearance Section */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Appearance</h2>
          <div style={styles.card}>
            <div style={styles.rowLast}>
              <span style={styles.rowLabel}>Theme</span>
              <div style={styles.themeButtons}>
                {mounted && themeOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    style={{
                      ...styles.themeButton,
                      ...(theme === option ? styles.themeButtonActive : {}),
                    }}
                    onClick={() => setTheme(option)}
                  >
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* About Section */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>About</h2>
          <div style={styles.card}>
            <div style={styles.row}>
              <span style={styles.rowLabel}>Agent</span>
              <span style={styles.rowValue}>Shrine</span>
            </div>
            <div style={styles.row}>
              <span style={styles.rowLabel}>Version</span>
              <span style={styles.rowValue}>0.1.0</span>
            </div>
            <div style={styles.rowLast}>
              <span style={styles.rowLabel}>Runtime</span>
              <span style={styles.rowValue}>Sovereign (VPS)</span>
            </div>
          </div>
        </div>
      </div>
      <style>{`
        .settings-back-btn:hover {
          background-color: var(--color-hover);
        }
      `}</style>
    </div>
  );
}
