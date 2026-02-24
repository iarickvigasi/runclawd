'use client';

import { useState, useCallback, type ReactNode } from 'react';

const styles = {
  wrapper: {
    borderRadius: '8px',
    border: '1px solid var(--color-border)',
    overflow: 'hidden',
    margin: '0.75rem 0',
    backgroundColor: 'var(--color-code-bg)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.5rem 1rem',
    backgroundColor: 'var(--color-bg-tertiary)',
    borderBottom: '1px solid var(--color-border)',
    fontSize: '0.75rem',
    color: 'var(--color-text-secondary)',
  },
  language: {
    fontFamily: "'SF Mono', 'Fira Code', 'Fira Mono', 'Roboto Mono', monospace",
    textTransform: 'lowercase' as const,
  },
  copyButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    border: 'none',
    background: 'none',
    transition: 'background-color 0.15s ease, color 0.15s ease',
  },
  pre: {
    margin: 0,
    padding: '1rem',
    overflowX: 'auto' as const,
    border: 'none',
    borderRadius: 0,
    backgroundColor: 'transparent',
  },
  code: {
    fontSize: '0.85em',
    lineHeight: 1.5,
    fontFamily: "'SF Mono', 'Fira Code', 'Fira Mono', 'Roboto Mono', monospace",
  },
};

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface CodeBlockProps {
  language: string;
  children: ReactNode;
}

export function CodeBlock({ language, children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const text = String(children);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may not be available
    }
  }, [children]);

  return (
    <div style={styles.wrapper}>
      <div style={styles.header}>
        <span style={styles.language}>{language}</span>
        <button type="button" onClick={handleCopy} style={styles.copyButton} className="code-copy-btn">
          {copied ? (
            <>
              <CheckIcon />
              Copied!
            </>
          ) : (
            <>
              <CopyIcon />
              Copy
            </>
          )}
        </button>
      </div>
      <pre style={styles.pre}>
        <code style={styles.code}>{children}</code>
      </pre>
    </div>
  );
}
