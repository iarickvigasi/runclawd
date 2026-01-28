'use client';

import { Check, Loader2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StepStatus = 'done' | 'active' | 'waiting';

interface ProvisionStepProps {
  label: string;
  status: StepStatus;
}

export function ProvisionStep({ label, status }: ProvisionStepProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 py-2 transition-all duration-300',
        status === 'done' && 'text-muted-foreground',
        status === 'active' && 'text-foreground',
        status === 'waiting' && 'text-muted-foreground/60'
      )}
    >
      {/* Icon */}
      <div className="shrink-0">
        {status === 'done' && (
          <div className="h-5 w-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
            <Check className="h-3 w-3 text-emerald-400" />
          </div>
        )}
        {status === 'active' && (
          <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center">
            <Loader2 className="h-3 w-3 text-primary animate-spin" />
          </div>
        )}
        {status === 'waiting' && (
          <div className="h-5 w-5 rounded-full border border-muted-foreground/30 flex items-center justify-center">
            <Circle className="h-2 w-2 text-muted-foreground/30" />
          </div>
        )}
      </div>

      {/* Label */}
      <span
        className={cn(
          'text-sm transition-all duration-300',
          status === 'active' && 'font-medium'
        )}
      >
        {label}
      </span>
    </div>
  );
}
