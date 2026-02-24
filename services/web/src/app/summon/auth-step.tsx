'use client';

import { SignUpButton } from '@clerk/nextjs';

interface AuthStepProps {
  shikigamiName: string;
}

/**
 * Auth step: triggers Clerk SignUp modal overlay.
 * The parent page watches useAuth().isSignedIn to detect when signup completes
 * and auto-advances to the provisioning step.
 */
export function AuthStep({ shikigamiName }: AuthStepProps) {
  return (
    <div style={styles.container}>
      <p style={styles.prompt}>Create an account to summon your Shikigami</p>
      <SignUpButton mode="modal">
        <button type="button" style={styles.button}>
          Summon {shikigamiName}
        </button>
      </SignUpButton>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1.25rem',
    padding: '1rem 0',
  },
  prompt: {
    fontSize: '1.125rem',
    color: 'var(--color-muted)',
    textAlign: 'center' as const,
  },
  button: {
    padding: '1rem 3rem',
    fontSize: '1.125rem',
    fontWeight: 600,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-bg)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    transition: 'opacity 0.2s ease',
  },
};
