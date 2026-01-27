'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { plans } from '@clawdbot/config';
import { useCreateCheckout } from '@/lib/hooks/use-billing';
import { Plus, Check } from 'lucide-react';
import type { PlanType } from '@clawdbot/types';

export function CreateInstanceButton() {
  const [open, setOpen] = useState(false);
  const checkoutMutation = useCreateCheckout();

  const handleSelectPlan = (planId: PlanType) => {
    checkoutMutation.mutate(planId);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Instance
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Choose a Plan</DialogTitle>
          <DialogDescription>
            Select the plan that best fits your needs.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4 md:grid-cols-3">
          {Object.values(plans).map((plan) => (
            <Card
              key={plan.id}
              className={`cursor-pointer transition-colors hover:border-primary ${
                plan.id === 'pro' ? 'border-primary' : ''
              }`}
              onClick={() => handleSelectPlan(plan.id)}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
                <div className="mt-2">
                  <span className="text-2xl font-bold">${plan.price}</span>
                  <span className="text-muted-foreground">/mo</span>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm">
                  {plan.features.slice(0, 4).map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <Check className="h-3 w-3 text-primary" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-4 w-full"
                  variant={plan.id === 'pro' ? 'default' : 'outline'}
                  disabled={checkoutMutation.isPending}
                >
                  {checkoutMutation.isPending ? 'Loading...' : 'Select'}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
