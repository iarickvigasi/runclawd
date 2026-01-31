'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import { plans } from '@clawdbot/config';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import posthog from 'posthog-js';

export function PricingSection() {
  const planList = Object.values(plans);

  return (
    <section id="pricing" className="py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Every plan includes Docker sandbox, UFW firewall, fail2ban, SSH key auth, auto-updates,
            and web terminal access.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {planList.map((plan) => {
            const isPro = plan.id === 'pro';
            return (
              <Card
                key={plan.id}
                className={isPro ? 'relative border-primary ring-1 ring-primary' : ''}
              >
                {isPro && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-primary text-primary-foreground text-xs px-3 py-1 rounded-full font-medium">
                      Most Popular
                    </span>
                  </div>
                )}
                <CardHeader>
                  <div className="mt-4">
                    <span className="text-4xl font-bold">${plan.price}</span>
                    <span className="text-muted-foreground">/month</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Hetzner {plan.hetzner.serverType.toUpperCase()} €{plan.infraCostEur}/mo + $
                    {plan.serviceFee} managed service
                  </p>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Link
                    href={`/sign-up?plan=${plan.id}`}
                    className="w-full"
                    onClick={() => {
                      posthog.capture('pricing_cta_clicked', {
                        plan_id: plan.id,
                        plan_name: plan.name,
                        plan_price: plan.price,
                        button_text: isPro ? 'Launch My Server' : 'Get Started',
                      });
                    }}
                  >
                    <Button className="w-full" variant={isPro ? 'default' : 'outline'}>
                      {isPro ? 'Launch My Server' : 'Get Started'}
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          All plans include: Docker sandbox · UFW Firewall · Fail2ban · SSH key auth · Encrypted
          terminal · Auto-updates · Web terminal
        </p>
      </div>
    </section>
  );
}
