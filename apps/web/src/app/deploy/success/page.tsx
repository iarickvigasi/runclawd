'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { api } from '@/lib/api/client';
import { plans } from '@clawdbot/config';
import { SuccessCelebration } from '@/components/features/deploy/success-celebration';
import { SuccessActions } from '@/components/features/deploy/success-actions';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import type { Instance } from '@clawdbot/types';

function DeploySuccessContent() {
  const searchParams = useSearchParams();
  const { getToken } = useAuth();
  const instanceId = searchParams.get('id');

  const [instance, setInstance] = useState<Instance | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!instanceId) {
      setLoading(false);
      return;
    }

    const fetchInstance = async () => {
      try {
        const token = await getToken();
        if (!token) return;

        const response = await api.getInstance(instanceId, token);
        setInstance(response.data as Instance);
      } catch {
        // Instance not found or error
      } finally {
        setLoading(false);
      }
    };

    fetchInstance();
  }, [instanceId, getToken]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const plan = instance ? plans[instance.plan] : null;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl text-center">
        {/* Celebration animation */}
        <SuccessCelebration />

        {/* Success message */}
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mt-8 mb-3">
          Your OpenClaw bot is running!
        </h1>

        {plan && (
          <p className="text-muted-foreground mb-10">
            Deployed on {plan.hetzner.serverType.toUpperCase()} · {plan.limits.cpu} vCPU ·{' '}
            {plan.limits.memoryGb}GB RAM
          </p>
        )}

        {/* Action cards */}
        <SuccessActions instanceId={instanceId} />
      </div>
    </div>
  );
}

export default function DeploySuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
          <LoadingSpinner />
        </div>
      }
    >
      <DeploySuccessContent />
    </Suspense>
  );
}
