'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { plans } from '@clawdbot/config';
import type { Instance } from '@clawdbot/types';

const XTermTerminal = dynamic(
  () => import('@/components/features/terminal/xterm-terminal').then((mod) => mod.XTermTerminal),
  { ssr: false }
);

interface DeployTerminalWrapperProps {
  instance: Instance;
}

export function DeployTerminalWrapper({ instance }: DeployTerminalWrapperProps) {
  const plan = plans[instance.plan];

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] animate-fade-in-up">
      {/* Slim header bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/40 bg-background/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          {/* Green pulsing dot */}
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <span className="font-semibold text-sm">OpenClaw</span>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {plan.hetzner.serverType.toUpperCase()} &middot; {plan.limits.cpu} vCPU &middot;{' '}
            {plan.limits.memoryGb}GB RAM
          </span>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <Link
            href="/dashboard"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            Dashboard
          </Link>
          <Link
            href="https://docs.openclaw.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            Docs
          </Link>
        </div>
      </div>

      {/* Terminal fills remaining space */}
      <div className="flex-1 min-h-0">
        <XTermTerminal instanceId={instance.id} />
      </div>
    </div>
  );
}
