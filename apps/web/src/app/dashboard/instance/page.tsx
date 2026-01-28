'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useInstance, useInstanceActivity } from '@/lib/hooks/use-instances';
import { InstanceDetails } from '@/components/features/instance/instance-details';
import { InstanceActions } from '@/components/features/instance/instance-actions';
import { ActivityLog } from '@/components/features/instance/activity-log';
import { LoadingSpinner } from '@/components/shared/loading-spinner';

function InstanceContent() {
  const searchParams = useSearchParams();
  const instanceId = searchParams.get('id');

  const { data: instance, isLoading, error } = useInstance(instanceId || '');
  const { data: activity } = useInstanceActivity(instanceId || '');

  if (!instanceId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-muted-foreground">No instance selected</p>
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
        <p className="text-destructive">Instance not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Instance Details</h1>
        <p className="text-muted-foreground">Customer ID: {instance.customerId}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <InstanceDetails instance={instance} />
          <ActivityLog logs={activity || []} />
        </div>
        <div>
          <InstanceActions instance={instance} />
        </div>
      </div>
    </div>
  );
}

export default function InstancePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 items-center justify-center">
          <LoadingSpinner />
        </div>
      }
    >
      <InstanceContent />
    </Suspense>
  );
}
