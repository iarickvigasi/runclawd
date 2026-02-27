'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { StatusBadge } from './status-badge';
import type { Instance } from '@clawdbot/types';
import { plans } from '@clawdbot/config';
import { Copy } from 'lucide-react';

interface InstanceDetailsProps {
  instance: Instance;
}

export function InstanceDetails({ instance }: InstanceDetailsProps) {
  const { toast } = useToast();
  const plan = plans[instance.plan];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Bot Information</span>
          <StatusBadge status={instance.status} />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Customer ID</p>
            <p className="font-mono text-sm">{instance.customerId}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Plan</p>
            <p className="text-sm">{plan?.name || instance.plan}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Server IP</p>
            <p className="font-mono text-sm">{instance.serverIp || 'Not assigned'}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Created</p>
            <p className="text-sm">
              {instance.createdAt ? new Date(instance.createdAt).toLocaleString() : 'Unknown'}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Provisioned</p>
            <p className="text-sm">
              {instance.provisionedAt
                ? new Date(instance.provisionedAt).toLocaleString()
                : 'Not yet'}
            </p>
          </div>
        </div>

        {instance.dashboardUrl && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Dashboard URL</span>
            <div className="flex items-center gap-2">
              <a
                href={instance.dashboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:underline truncate max-w-[200px]"
              >
                {instance.dashboardUrl}
              </a>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => {
                  navigator.clipboard.writeText(instance.dashboardUrl!);
                  toast({ title: 'Copied!', description: 'Dashboard URL copied to clipboard' });
                }}
              >
                <Copy className="h-3 w-3" />
              </Button>
            </div>
          </div>
        )}

        {plan && (
          <div className="border-t pt-4">
            <p className="mb-2 text-sm font-medium text-muted-foreground">Resources</p>
            <div className="grid gap-2 md:grid-cols-3">
              <div className="rounded-lg bg-muted p-3">
                <p className="text-xs text-muted-foreground">CPU</p>
                <p className="text-lg font-semibold">{plan.limits.cpu} vCPU</p>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <p className="text-xs text-muted-foreground">Memory</p>
                <p className="text-lg font-semibold">{plan.limits.memoryGb} GB</p>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <p className="text-xs text-muted-foreground">Storage</p>
                <p className="text-lg font-semibold">{plan.limits.storageGb} GB</p>
              </div>
            </div>
          </div>
        )}

        {instance.errorMessage && (
          <div className="rounded-lg bg-destructive/10 p-4">
            <p className="text-sm font-medium text-destructive">Error</p>
            <p className="text-sm text-destructive">{instance.errorMessage}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
