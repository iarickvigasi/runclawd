'use client';

import { ProvisionStep, type StepStatus } from './provision-step';
import { Card, CardContent } from '@/components/ui/card';
import type { ProvisioningProgress, ProvisioningStep } from '@clawdbot/types';

interface ProvisionProgressProps {
  progress: ProvisioningProgress | null;
  waitingForPayment?: boolean;
}

const STEPS: { key: ProvisioningStep; label: string }[] = [
  { key: 'creating_server', label: 'Creating dedicated server' },
  { key: 'creating_volume', label: 'Attaching storage volume' },
  { key: 'configuring_firewall', label: 'Setting up firewall (UFW)' },
  { key: 'installing_packages', label: 'Installing fail2ban & tools' },
  { key: 'installing_docker', label: 'Configuring Docker sandbox' },
  { key: 'installing_moltbot', label: 'Installing Moltbot' },
  { key: 'connecting_network', label: 'Connecting encrypted network' },
  { key: 'health_check', label: 'Running final health check' },
];

const STEP_ORDER: Record<ProvisioningStep, number> = {
  queued: 0,
  creating_server: 1,
  creating_volume: 2,
  configuring_firewall: 3,
  installing_packages: 4,
  installing_docker: 5,
  installing_moltbot: 6,
  connecting_network: 7,
  health_check: 8,
  complete: 9,
  error: -1,
};

function getStepStatus(
  stepKey: ProvisioningStep,
  currentStep: ProvisioningStep | null
): StepStatus {
  if (!currentStep) return 'waiting';
  if (currentStep === 'error') return 'waiting';

  const stepIndex = STEP_ORDER[stepKey];
  const currentIndex = STEP_ORDER[currentStep];

  if (stepIndex < currentIndex) return 'done';
  if (stepIndex === currentIndex) return 'active';
  return 'waiting';
}

export function ProvisionProgress({ progress, waitingForPayment }: ProvisionProgressProps) {
  const currentStep = progress?.step ?? null;
  const percent = progress?.percent ?? 0;

  return (
    <Card>
      <CardContent className="pt-6">
        {/* Payment processing step (special case) */}
        <ProvisionStep
          label="Processing payment"
          status={waitingForPayment ? 'active' : 'done'}
        />

        {/* Regular provisioning steps */}
        {STEPS.map((step) => (
          <ProvisionStep
            key={step.key}
            label={step.label}
            status={
              waitingForPayment
                ? 'waiting'
                : getStepStatus(step.key, currentStep)
            }
          />
        ))}

        {/* Progress bar */}
        <div className="mt-6 pt-4 border-t">
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-emerald-400 transition-all duration-500 ease-out"
              style={{ width: `${Math.max(0, percent)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground text-center">
            {waitingForPayment
              ? 'Verifying payment...'
              : progress?.message || 'Preparing...'}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
