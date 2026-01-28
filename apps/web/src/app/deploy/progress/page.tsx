'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { api } from '@/lib/api/client';
import { useProvisionStream } from '@/lib/hooks/use-provision-stream';
import { ProvisionProgress } from '@/components/features/deploy/provision-progress';
import { ProvisionTips } from '@/components/features/deploy/provision-tips';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type { Instance } from '@clawdbot/types';

function DeployProgressContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getToken } = useAuth();

  const checkoutSuccess = searchParams.get('checkout') === 'success';

  const [instance, setInstance] = useState<Instance | null>(null);
  const [waitingForInstance, setWaitingForInstance] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { progress } = useProvisionStream(instance?.id ?? null);

  // Poll for instance creation (handles Stripe webhook race condition)
  useEffect(() => {
    if (!checkoutSuccess) {
      router.replace('/deploy');
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 30; // 60 seconds (2s intervals)

    const pollForInstance = async () => {
      try {
        const token = await getToken();
        if (!token || cancelled) return;

        const response = await api.getInstances(token);
        const instances = response.data as Instance[];

        // Find the most recently created instance that's pending or provisioning
        const newInstance = instances
          .filter((i) => i.status === 'pending' || i.status === 'provisioning' || i.status === 'starting')
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

        if (newInstance) {
          setInstance(newInstance);
          setWaitingForInstance(false);
          return;
        }

        // Also check for recently completed instances (in case it was super fast)
        const recentRunning = instances
          .filter((i) => i.status === 'running')
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

        if (recentRunning) {
          const createdAt = new Date(recentRunning.createdAt).getTime();
          const fiveMinAgo = Date.now() - 5 * 60 * 1000;
          if (createdAt > fiveMinAgo) {
            // This instance was created recently, redirect to success
            router.replace(`/deploy/success?id=${recentRunning.id}`);
            return;
          }
        }

        attempts++;
        if (attempts >= maxAttempts) {
          setError('Timed out waiting for your instance to be created. Please contact support.');
          setWaitingForInstance(false);
          return;
        }

        // Poll again
        setTimeout(pollForInstance, 2000);
      } catch {
        if (!cancelled) {
          setError('Failed to check instance status. Please refresh the page.');
          setWaitingForInstance(false);
        }
      }
    };

    pollForInstance();

    return () => {
      cancelled = true;
    };
  }, [checkoutSuccess, getToken, router]);

  // Redirect to success on completion
  useEffect(() => {
    if (progress?.step === 'complete' && instance) {
      router.replace(`/deploy/success?id=${instance.id}`);
    }
  }, [progress?.step, instance, router]);

  // Error state
  if (error || progress?.step === 'error') {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-6">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Deployment Failed</h1>
          <p className="text-muted-foreground mb-6">
            {progress?.error || error || 'An unexpected error occurred during deployment.'}
          </p>
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={() => router.push('/deploy')}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
            <Button onClick={() => window.open('mailto:support@moltbots.cloud', '_blank')}>
              Contact Support
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Your Moltbot is spinning up
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            {waitingForInstance ? 'Processing payment...' : 'This usually takes 2-4 minutes'}
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-[1fr,300px]">
          {/* Progress steps */}
          <ProvisionProgress
            progress={progress}
            waitingForPayment={waitingForInstance}
          />

          {/* Tips sidebar */}
          <ProvisionTips />
        </div>
      </div>
    </div>
  );
}

export default function DeployProgressPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
          <LoadingSpinner />
        </div>
      }
    >
      <DeployProgressContent />
    </Suspense>
  );
}
