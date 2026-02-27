'use client';

import { useCreateCheckout } from '@/lib/hooks/use-billing';
import { Button } from '@/components/ui/button';
import { Loader2, Rocket } from 'lucide-react';
import type { PlanType } from '@clawdbot/types';
import posthog from 'posthog-js';

interface DeployButtonProps {
  plan: PlanType | null;
}

export function DeployButton({ plan }: DeployButtonProps) {
  const checkoutMutation = useCreateCheckout();

  const handleDeploy = () => {
    if (!plan) return;
    posthog.capture('checkout_initiated', {
      plan_id: plan,
    });
    checkoutMutation.mutate(plan);
  };

  return (
    <Button
      size="lg"
      className="w-full"
      onClick={handleDeploy}
      disabled={!plan || checkoutMutation.isPending}
    >
      {checkoutMutation.isPending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Redirecting to checkout...
        </>
      ) : (
        <>
          <Rocket className="mr-2 h-4 w-4" />
          Deploy My OpenClaw
        </>
      )}
    </Button>
  );
}
