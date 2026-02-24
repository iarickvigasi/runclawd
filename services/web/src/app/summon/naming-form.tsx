'use client';

import posthog from 'posthog-js';
import { useEffect, useMemo, useRef, useState } from 'react';

const PLACEHOLDERS = ['Kuro', 'Atlas', 'Ember', 'Sage', 'Nova'];

interface NamingFormProps {
  onSubmit: (name: string) => void;
  disabled: boolean;
}

export function NamingForm({ onSubmit, disabled }: NamingFormProps) {
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();
  const isValid = trimmed.length > 0 && trimmed.length <= 30;

  // Focus input on mount (accessible alternative to autoFocus attribute)
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const placeholder = useMemo(
    () => PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)],
    [],
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || disabled) return;

    try {
      posthog.capture('name_entered', { name: trimmed });
    } catch {
      // PostHog not initialized -- no-op
    }

    onSubmit(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      <h1 style={styles.heading}>Name your Shikigami</h1>
      <p style={styles.subtitle}>Give your spirit a name</p>

      <div style={styles.inputWrapper}>
        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={placeholder}
          maxLength={30}
          disabled={disabled}
          className={isValid ? 'input-glow' : ''}
          style={{
            ...styles.input,
            ...(disabled ? styles.inputDisabled : {}),
          }}
          aria-label="Shikigami name"
        />
      </div>

      <button
        type="submit"
        disabled={!isValid || disabled}
        style={{
          ...styles.button,
          ...(!isValid || disabled ? styles.buttonDisabled : {}),
        }}
      >
        Proceed
      </button>
    </form>
  );
}

const styles: Record<string, React.CSSProperties> = {
  form: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1.5rem',
    width: '100%',
  },
  heading: {
    fontFamily: 'var(--font-serif)',
    fontSize: '2.5rem',
    fontWeight: 700,
    textAlign: 'center' as const,
    color: 'var(--color-text)',
  },
  subtitle: {
    fontSize: '1.125rem',
    color: 'var(--color-muted)',
    textAlign: 'center' as const,
    marginTop: '-0.5rem',
  },
  inputWrapper: {
    width: '100%',
    marginTop: '1rem',
  },
  input: {
    width: '100%',
    fontSize: '1.5rem',
    padding: '1rem 1.25rem',
    textAlign: 'center' as const,
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--color-surface)',
    color: 'var(--color-text)',
    outline: 'none',
    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
  },
  inputDisabled: {
    opacity: 0.6,
    cursor: 'default',
  },
  button: {
    padding: '0.875rem 2.5rem',
    fontSize: '1rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-bg)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    transition: 'opacity 0.2s ease',
    cursor: 'pointer',
  },
  buttonDisabled: {
    opacity: 0.3,
    cursor: 'not-allowed',
  },
};
