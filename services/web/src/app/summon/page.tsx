'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect, useRef, useState } from 'react';
import { type ApiResponse, useApiClient } from '../../lib/api-client';
import { AuthStep } from './auth-step';
import { NamingForm } from './naming-form';
import { ProvisioningLoader } from './provisioning-loader';
import { SuccessScreen } from './success-screen';

type OnboardingStep = 'naming' | 'auth' | 'provisioning' | 'success' | 'queued';

interface ShikigamiData {
  id: string;
  name: string;
  subdomain: string;
  status: string;
}

export default function SummonPage() {
  const { isSignedIn, isLoaded } = useAuth();
  const { apiFetch } = useApiClient();
  const [step, setStep] = useState<OnboardingStep>('naming');
  const [shikigamiName, setShikigamiName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [checking, setChecking] = useState(true);
  const prevSignedIn = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only check on auth state changes, not when apiFetch reference changes
  useEffect(() => {
    if (!isLoaded) return;

    if (isSignedIn) {
      apiFetch<ShikigamiData>('/api/users/me/shikigami')
        .then((res: ApiResponse<ShikigamiData>) => {
          if (res.ok && res.data) {
            // Already has a Shikigami -- redirect to dashboard
            window.location.href = '/dashboard';
            return;
          }
          setChecking(false);
        })
        .catch(() => {
          setChecking(false);
        });
    } else {
      setChecking(false);
    }
  }, [isLoaded, isSignedIn]);

  // Detect auth completion (Clerk modal closes, isSignedIn flips to true)
  useEffect(() => {
    if (!isLoaded) return;

    if (isSignedIn && !prevSignedIn.current && step === 'auth') {
      setStep('provisioning');
    }

    // If user is already signed in when they arrive and submits name, skip auth
    if (isSignedIn && step === 'naming') {
      // They're signed in but don't have a Shikigami (otherwise redirect above would fire)
      // Stay on naming step -- they'll skip auth after entering name
    }

    prevSignedIn.current = !!isSignedIn;
  }, [isSignedIn, isLoaded, step]);

  function handleNameSubmit(name: string) {
    setShikigamiName(name);

    // If already signed in, skip auth step
    if (isSignedIn) {
      setStep('provisioning');
    } else {
      setStep('auth');
    }
  }

  function handleProvisioningComplete(sub: string) {
    setSubdomain(sub);
    setStep('success');
  }

  function handleQueued() {
    setStep('queued');
  }

  if (!isLoaded || checking) {
    return (
      <main style={styles.container}>
        <div style={styles.content}>
          <p style={styles.loadingText} className="loading-breathe">
            Loading...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main style={styles.container}>
      <div style={styles.content}>
        {/* Step 1: Naming */}
        <div
          className={`step-enter ${step === 'naming' || shikigamiName ? 'step-active' : ''}`}
          style={{ ...styles.stepWrapper, display: 'block' }}
        >
          <NamingForm
            onSubmit={handleNameSubmit}
            disabled={step !== 'naming'}
          />
        </div>

        {/* Step 2: Auth */}
        {step === 'auth' && (
          <div className="step-enter step-active" style={styles.stepWrapper}>
            <AuthStep shikigamiName={shikigamiName} />
          </div>
        )}

        {/* Step 3: Provisioning */}
        {step === 'provisioning' && (
          <div className="step-enter step-active" style={styles.stepWrapper}>
            <ProvisioningLoader
              shikigamiName={shikigamiName}
              onComplete={handleProvisioningComplete}
              onQueued={handleQueued}
            />
          </div>
        )}

        {/* Step 4: Success */}
        {step === 'success' && (
          <div className="step-enter step-active" style={styles.stepWrapper}>
            <SuccessScreen
              shikigamiName={shikigamiName}
              subdomain={subdomain}
            />
          </div>
        )}

        {/* Step 4a: Queued */}
        {step === 'queued' && (
          <div className="step-enter step-active" style={styles.stepWrapper}>
            <div style={styles.queuedContainer}>
              <h2 style={styles.queuedHeading}>
                Your Shikigami is being prepared
              </h2>
              <p style={styles.queuedText}>
                We are setting up {shikigamiName}&apos;s home. You will receive
                an email when it is ready.
              </p>
              <p style={styles.queuedSubtext}>
                This usually takes just a few minutes. You can safely close this
                page.
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    padding: '2rem 1rem',
  },
  content: {
    width: '100%',
    maxWidth: '600px',
    display: 'flex',
    flexDirection: 'column',
    gap: '3rem',
  },
  stepWrapper: {
    width: '100%',
  },
  loadingText: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.25rem',
    color: 'var(--color-muted)',
    textAlign: 'center' as const,
  },
  queuedContainer: {
    textAlign: 'center' as const,
    padding: '2rem 0',
  },
  queuedHeading: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.75rem',
    marginBottom: '1rem',
  },
  queuedText: {
    fontSize: '1.125rem',
    color: 'var(--color-muted)',
    lineHeight: '1.6',
    marginBottom: '0.75rem',
  },
  queuedSubtext: {
    fontSize: '0.875rem',
    color: 'var(--color-muted)',
  },
};
