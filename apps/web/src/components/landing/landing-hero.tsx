'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';

const terminalLines = [
  { text: '$ openclaw deploy --plan pro', style: 'text-white' },
  { text: '✓ Provisioning dedicated VM (cx32, 4 vCPU, 8GB RAM)', style: 'text-emerald-400' },
  { text: '✓ Installing OpenClaw v1.8.2', style: 'text-emerald-400' },
  { text: '✓ Configuring Docker sandbox', style: 'text-emerald-400' },
  { text: '✓ Enabling firewall (UFW + fail2ban)', style: 'text-emerald-400' },
  { text: '✓ Securing SSH (key-only, root disabled)', style: 'text-emerald-400' },
  { text: '✓ Connecting encrypted network', style: 'text-emerald-400' },
  { text: '✓ Ready! Your OpenClaw bot is live.', style: 'text-emerald-400' },
];

function TypingTerminal() {
  const [visibleLines, setVisibleLines] = useState(0);

  useEffect(() => {
    if (visibleLines >= terminalLines.length) return;
    const delay = visibleLines === 0 ? 500 : 400;
    const timer = setTimeout(() => setVisibleLines((v) => v + 1), delay);
    return () => clearTimeout(timer);
  }, [visibleLines]);

  return (
    <div className="mx-auto mt-12 max-w-2xl rounded-lg border border-border bg-[hsl(222,84%,3%)] shadow-2xl shadow-primary/5">
      {/* Title bar */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-red-500" />
        <span className="h-3 w-3 rounded-full bg-yellow-500" />
        <span className="h-3 w-3 rounded-full bg-green-500" />
        <span className="ml-2 text-xs text-muted-foreground">openclaw.ai — deploy</span>
      </div>

      {/* Terminal body */}
      <div className="p-4 font-mono text-sm leading-relaxed">
        {terminalLines.slice(0, visibleLines).map((line, i) => (
          <div key={i} className={line.style}>
            {line.text === '$ openclaw deploy --plan pro' ? (
              <>
                <span className="text-muted-foreground">$ </span>
                <span className="text-white">openclaw deploy --plan pro</span>
              </>
            ) : (
              <>
                <span className="text-emerald-400">✓</span>
                <span className="text-muted-foreground">{line.text.slice(1)}</span>
              </>
            )}
          </div>
        ))}
        {visibleLines < terminalLines.length && (
          <span className="inline-block w-2 h-4 bg-foreground animate-pulse" />
        )}
        {visibleLines >= terminalLines.length && (
          <span className="inline-block w-2 h-4 bg-foreground animate-pulse" />
        )}
      </div>
    </div>
  );
}

export function LandingHero() {
  return (
    <section className="pt-32 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 rounded-full bg-muted px-4 py-1.5 text-sm text-muted-foreground mb-8">
          <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
          Based on OpenClaw — 68,000+ GitHub Stars
        </div>

        {/* Headline */}
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
          Your own OpenClaw bot. Running in 5 minutes.{' '}
          <span className="bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">
            Secured by default.
          </span>
        </h1>

        {/* Subheadline */}
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          We provision a private, hardened server with Docker sandbox, firewall, and auto-updates.
          Your AI keys never leave your machine. The setup nightmare? Already solved, with
          enterprise level security.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex justify-center gap-4">
          <Link href="/sign-up?plan=pro">
            <Button size="lg">Launch My Server →</Button>
          </Link>
          <a href="#pricing">
            <Button size="lg" variant="outline">
              View Pricing ↓
            </Button>
          </a>
        </div>

        {/* Terminal animation */}
        <TypingTerminal />
      </div>
    </section>
  );
}
