'use client';

import { useInstances } from '@/lib/hooks/use-instances';
import { InstanceCard } from '@/components/features/instance/instance-card';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { CreateInstanceButton } from '@/components/features/instance/create-instance-button';

export default function DashboardPage() {
  const { data: instances, isLoading, error } = useInstances();

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-destructive">Failed to load instances</p>
      </div>
    );
  }

  if (!instances || instances.length === 0) {
    return (
      <EmptyState
        title="No instances yet"
        description="Create your first ClawdBot instance to get started."
        action={<CreateInstanceButton />}
      />
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Your Instances</h1>
          <p className="text-muted-foreground">Manage your ClawdBot instances</p>
        </div>
        <CreateInstanceButton />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {instances.map((instance) => (
          <InstanceCard key={instance.id} instance={instance} />
        ))}
      </div>
    </div>
  );
}
