'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { plans } from '@clawdbot/config';
import type { PlanType } from '@clawdbot/types';
import { PlanSelector } from '@/components/features/deploy/plan-selector';
import { DeployButton } from '@/components/features/deploy/deploy-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

function DeployContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const planParam = searchParams.get('plan') as PlanType | null;
  const checkoutCanceled = searchParams.get('checkout') === 'canceled';

  const [selectedPlan, setSelectedPlan] = useState<PlanType | null>(planParam);
  const [showPlanSelector, setShowPlanSelector] = useState(!planParam);

  // Show toast if checkout was canceled
  useEffect(() => {
    if (checkoutCanceled) {
      toast({
        title: 'Checkout canceled',
        description: 'Your checkout was canceled. You can try again when ready.',
      });
    }
  }, [checkoutCanceled, toast]);

  const plan = selectedPlan ? plans[selectedPlan] : null;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Deploy Your OpenClaw</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Your dedicated AI server, ready in minutes
          </p>
        </div>

        {showPlanSelector || !selectedPlan ? (
          <PlanSelector
            selectedPlan={selectedPlan}
            onSelect={(planId) => {
              setSelectedPlan(planId);
              setShowPlanSelector(false);
            }}
          />
        ) : (
          <div className="max-w-md mx-auto">
            {/* Selected plan summary */}
            <Card className="border-primary">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">{plan?.name} Plan</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPlanSelector(true)}
                    className="text-muted-foreground"
                  >
                    Change plan
                    {showPlanSelector ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Specs */}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {plan?.limits.cpu} vCPU · {plan?.limits.memoryGb}GB RAM ·{' '}
                    {plan?.limits.storageGb}GB SSD
                  </span>
                  <span className="font-semibold text-lg">${plan?.price}/mo</span>
                </div>

                {/* Features */}
                <ul className="space-y-2 text-sm">
                  {plan?.features.slice(0, 4).map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-muted-foreground">
                      <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {/* Deploy button */}
                <div className="pt-4">
                  <DeployButton plan={selectedPlan} />
                </div>

                <p className="text-xs text-center text-muted-foreground">
                  Secure checkout powered by Stripe. Cancel anytime.
                </p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DeployPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
          <LoadingSpinner />
        </div>
      }
    >
      <DeployContent />
    </Suspense>
  );
}
