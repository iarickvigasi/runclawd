'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from './status-badge';
import type { Instance } from '@clawdbot/types';
import { Terminal, Settings, Play, Square } from 'lucide-react';
import { useStartInstance, useStopInstance } from '@/lib/hooks/use-instances';

interface InstanceCardProps {
  instance: Instance;
}

export function InstanceCard({ instance }: InstanceCardProps) {
  const startMutation = useStartInstance();
  const stopMutation = useStopInstance();

  const isTransitioning =
    instance.status === 'provisioning' ||
    instance.status === 'starting' ||
    instance.status === 'stopping' ||
    instance.status === 'deprovisioning';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">{instance.customerId}</CardTitle>
        <StatusBadge status={instance.status} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm text-muted-foreground">
          <p>Plan: {instance.plan}</p>
          {instance.provisionedAt && (
            <p>Created: {new Date(instance.provisionedAt).toLocaleDateString()}</p>
          )}
        </div>

        <div className="flex gap-2">
          {instance.status === 'running' && (
            <Link href={`/dashboard/terminal?id=${instance.id}`}>
              <Button size="sm" variant="outline">
                <Terminal className="mr-2 h-4 w-4" />
                Terminal
              </Button>
            </Link>
          )}

          {instance.status === 'stopped' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => startMutation.mutate(instance.id)}
              disabled={startMutation.isPending}
            >
              <Play className="mr-2 h-4 w-4" />
              Start
            </Button>
          )}

          {instance.status === 'running' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => stopMutation.mutate(instance.id)}
              disabled={stopMutation.isPending}
            >
              <Square className="mr-2 h-4 w-4" />
              Stop
            </Button>
          )}

          <Link href={`/dashboard/instance?id=${instance.id}`}>
            <Button size="sm" variant="ghost">
              <Settings className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {isTransitioning && (
          <p className="text-xs text-muted-foreground">
            {instance.status === 'provisioning' && 'Setting up your instance...'}
            {instance.status === 'starting' && 'Starting instance...'}
            {instance.status === 'stopping' && 'Stopping instance...'}
            {instance.status === 'deprovisioning' && 'Removing instance...'}
          </p>
        )}

        {instance.status === 'error' && instance.errorMessage && (
          <p className="text-xs text-destructive">{instance.errorMessage}</p>
        )}
      </CardContent>
    </Card>
  );
}
