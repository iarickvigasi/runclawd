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
    text: 'Docker sandbox active — your AI runs in an isolated container for an added layer of isolation.',
  },
  {
    emoji: '🛡️',
    text: 'UFW firewall active — all inbound ports are blocked except SSH (port 22). Your bot can open additional ports if needed.',
  },
  {
    emoji: '🚫',
    text: 'fail2ban monitors SSH — after 5 failed login attempts, the IP is banned for 1 hour.',
  },
  {
    emoji: '🔒',
    text: 'Your web terminal connects over HTTPS to our backend, which bridges to SSH on your server. The SSH key is decrypted in memory only during the session.',
  },
  {
    emoji: '🔄',
    text: 'Auto-updates enabled — security patches are applied automatically.',
  },
  {
    emoji: '⚠️',
    text: 'The bot runs with root access on your VM — it can install packages, open ports, and modify system files. You control what it does.',
  },
  {
    emoji: '🔑',
    text: 'You can replace the SSH key on your server at any time and connect directly via any SSH client.',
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
        <div className={`transition-opacity duration-300 ${fadeIn ? 'opacity-100' : 'opacity-0'}`}>
          <span className="text-2xl mb-2 block">{tip.emoji}</span>
          <p className="text-sm text-muted-foreground leading-relaxed">{tip.text}</p>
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
