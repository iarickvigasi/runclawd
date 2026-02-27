'use client';

import { plans } from '@clawdbot/config';
import type { PlanType } from '@clawdbot/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import posthog from 'posthog-js';

interface PlanSelectorProps {
  selectedPlan: PlanType | null;
  onSelect: (planId: PlanType) => void;
}

export function PlanSelector({ selectedPlan, onSelect }: PlanSelectorProps) {
  const planList = Object.values(plans);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {planList.map((plan) => {
        const isSelected = selectedPlan === plan.id;
        const isPro = plan.id === 'pro';

        return (
          <Card
            key={plan.id}
            className={cn(
              'cursor-pointer transition-all hover:border-primary/50',
              isSelected && 'border-primary ring-2 ring-primary/20',
              isPro && !isSelected && 'border-primary/30'
            )}
            onClick={() => {
              posthog.capture('plan_selected', {
                plan_id: plan.id,
                plan_name: plan.name,
                plan_price: plan.price,
                plan_cpu: plan.limits.cpu,
                plan_memory_gb: plan.limits.memoryGb,
                plan_storage_gb: plan.limits.storageGb,
              });
              onSelect(plan.id);
            }}
          >
            {isPro && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="bg-primary text-primary-foreground text-xs px-3 py-1 rounded-full font-medium">
                  Most Popular
                </span>
              </div>
            )}

            <CardHeader className="pb-3 pt-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {isSelected && (
                  <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-3 w-3 text-primary-foreground" />
                  </div>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{plan.description}</p>
              <div className="mt-3">
                <span className="text-3xl font-bold">${plan.price}</span>
                <span className="text-muted-foreground">/month</span>
              </div>
            </CardHeader>

            <CardContent>
              {/* Specs summary */}
              <div className="mb-4 pb-4 border-b text-sm text-muted-foreground">
                {plan.limits.cpu} vCPU · {plan.limits.memoryGb}GB RAM · {plan.limits.storageGb}GB
                SSD
              </div>

              {/* Features */}
              <ul className="space-y-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
