'use client';

import { Suspense, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useInstance } from '@/lib/hooks/use-instances';
import { XTermTerminal } from '@/components/features/terminal/xterm-terminal';
import { TerminalHeader } from '@/components/features/terminal/terminal-header';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import posthog from 'posthog-js';

function TerminalContent() {
  const searchParams = useSearchParams();
  const instanceId = searchParams.get('id');
  const hasTrackedOpen = useRef(false);

  const { data: instance, isLoading, error } = useInstance(instanceId || '');

  // Track terminal page opened
  useEffect(() => {
    if (instance && instance.status === 'running' && !hasTrackedOpen.current) {
      hasTrackedOpen.current = true;
      posthog.capture('terminal_opened', {
        instance_id: instance.id,
        plan_id: instance.plan,
      });
    }
  }, [instance]);

  if (!instanceId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-muted-foreground">No bot selected</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (error || !instance) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-destructive">Bot not found</p>
      </div>
    );
  }

  if (instance.status !== 'running') {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-muted-foreground">
          Bot is not running. Start the bot to access the terminal.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-10rem)] flex-col">
      <TerminalHeader instance={instance} />
      <div className="flex-1 rounded-lg border bg-black p-2">
        <XTermTerminal instanceId={instance.id} />
      </div>
    </div>
  );
}

export default function TerminalPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 items-center justify-center">
          <LoadingSpinner />
        </div>
      }
    >
      <TerminalContent />
    </Suspense>
  );
}
