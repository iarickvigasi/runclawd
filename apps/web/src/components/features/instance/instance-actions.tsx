'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useStartInstance,
  useStopInstance,
  useRestartInstance,
  useDeleteInstance,
  useRetryInstance,
} from '@/lib/hooks/use-instances';
import type { Instance } from '@clawdbot/types';
import { Play, Square, RotateCcw, Trash2, ExternalLink, Copy, RefreshCw } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import posthog from 'posthog-js';

interface InstanceActionsProps {
  instance: Instance;
}

export function InstanceActions({ instance }: InstanceActionsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const startMutation = useStartInstance();
  const stopMutation = useStopInstance();
  const restartMutation = useRestartInstance();
  const deleteMutation = useDeleteInstance();
  const retryMutation = useRetryInstance();

  const isLoading =
    startMutation.isPending ||
    stopMutation.isPending ||
    restartMutation.isPending ||
    deleteMutation.isPending ||
    retryMutation.isPending;

  const trackAction = (action: string) => {
    posthog.capture('instance_action_performed', {
      instance_id: instance.id,
      plan_id: instance.plan,
      action,
      previous_status: instance.status,
    });
  };

  const handleDelete = async () => {
    trackAction('delete');
    await deleteMutation.mutateAsync(instance.id);
    setDeleteDialogOpen(false);
    router.push('/dashboard');
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {instance.dashboardUrl && (
            <>
              <a
                href={instance.dashboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <Button className="w-full">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open Dashboard
                </Button>
              </a>
              <Button
                className="w-full"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(instance.dashboardUrl!);
                  toast({ title: 'Copied!', description: 'Dashboard URL copied to clipboard' });
                }}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy Dashboard URL
              </Button>
            </>
          )}

          {instance.status === 'running' && (
            <>
              <Button
                className="w-full"
                variant="outline"
                onClick={() => {
                  trackAction('restart');
                  restartMutation.mutate(instance.id);
                }}
                disabled={isLoading}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Restart
              </Button>
              <Button
                className="w-full"
                variant="outline"
                onClick={() => {
                  trackAction('stop');
                  stopMutation.mutate(instance.id);
                }}
                disabled={isLoading}
              >
                <Square className="mr-2 h-4 w-4" />
                Stop
              </Button>
            </>
          )}

          {instance.status === 'stopped' && (
            <Button
              className="w-full"
              onClick={() => {
                trackAction('start');
                startMutation.mutate(instance.id);
              }}
              disabled={isLoading}
            >
              <Play className="mr-2 h-4 w-4" />
              Start
            </Button>
          )}

          {instance.status === 'error' && (
            <Button
              className="w-full"
              onClick={() => {
                trackAction('retry');
                retryMutation.mutate(instance.id);
              }}
              disabled={isLoading}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry Provisioning
            </Button>
          )}

          <Button
            className="w-full"
            variant="destructive"
            onClick={() => setDeleteDialogOpen(true)}
            disabled={isLoading || instance.status === 'deprovisioning'}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Bot
          </Button>
        </CardContent>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Bot</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this bot? This action cannot be undone. All data will
              be permanently deleted after the grace period.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
