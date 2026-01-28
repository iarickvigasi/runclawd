'use client';

import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Terminal, BookOpen, LayoutDashboard, ArrowRight } from 'lucide-react';

interface SuccessActionsProps {
  instanceId: string | null;
}

export function SuccessActions({ instanceId }: SuccessActionsProps) {
  const actions = [
    {
      icon: Terminal,
      title: 'Open Terminal',
      description: 'Start using your Moltbot right away',
      href: instanceId ? `/dashboard/terminal?id=${instanceId}` : '/dashboard/terminal',
      primary: true,
    },
    {
      icon: BookOpen,
      title: 'Read the Docs',
      description: 'Learn how to get the most out of Moltbot',
      href: 'https://docs.moltbots.cloud',
      external: true,
    },
    {
      icon: LayoutDashboard,
      title: 'Go to Dashboard',
      description: 'Manage your instance and settings',
      href: '/dashboard',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {actions.map((action) => {
        const Icon = action.icon;
        const content = (
          <Card
            className={`h-full transition-all hover:border-primary/50 ${
              action.primary ? 'border-primary bg-primary/5' : ''
            }`}
          >
            <CardContent className="pt-6 text-center">
              <div
                className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                  action.primary
                    ? 'bg-primary/20 text-primary'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="font-semibold mb-1">{action.title}</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {action.description}
              </p>
              <Button
                variant={action.primary ? 'default' : 'outline'}
                size="sm"
                className="w-full"
              >
                {action.title}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        );

        if (action.external) {
          return (
            <a
              key={action.title}
              href={action.href}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              {content}
            </a>
          );
        }

        return (
          <Link key={action.title} href={action.href} className="block">
            {content}
          </Link>
        );
      })}
    </div>
  );
}
