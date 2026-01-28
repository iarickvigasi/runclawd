'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Lightbulb } from 'lucide-react';

const TIPS = [
  {
    emoji: '🇩🇪',
    text: 'Your server is in Falkenstein, Germany — one of the most energy-efficient data centers in Europe.',
  },
  {
    emoji: '🔐',
    text: 'Your API keys are stored on YOUR server only — we never have access to them.',
  },
  {
    emoji: '🐳',
    text: 'Docker sandbox active — your AI runs in an isolated container and can\'t access the host system.',
  },
  {
    emoji: '🛡️',
    text: 'UFW firewall configured — only necessary ports are open, everything else is blocked.',
  },
  {
    emoji: '🚫',
    text: 'fail2ban protects against brute-force attacks — malicious IPs are automatically banned.',
  },
  {
    emoji: '🔒',
    text: 'All traffic routed through Tailscale encrypted tunnel — no public ports exposed.',
  },
  {
    emoji: '🔄',
    text: 'Auto-updates enabled — security patches are applied automatically.',
  },
  {
    emoji: '💾',
    text: 'Daily backups configured — your data is safe and recoverable.',
  },
];

export function ProvisionTips() {
  const [currentTip, setCurrentTip] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFadeIn(false);
      setTimeout(() => {
        setCurrentTip((prev) => (prev + 1) % TIPS.length);
        setFadeIn(true);
      }, 300);
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  const tip = TIPS[currentTip];

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-yellow-500" />
          Did you know?
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div
          className={`transition-opacity duration-300 ${
            fadeIn ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span className="text-2xl mb-2 block">{tip.emoji}</span>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {tip.text}
          </p>
        </div>

        {/* Tip indicators */}
        <div className="flex gap-1 mt-4 justify-center">
          {TIPS.map((_, index) => (
            <div
              key={index}
              className={`h-1 w-1 rounded-full transition-colors ${
                index === currentTip ? 'bg-primary' : 'bg-muted'
              }`}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
