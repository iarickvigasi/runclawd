import { cn } from '@/lib/utils';
import type { InstanceStatus } from '@clawdbot/types';

interface StatusBadgeProps {
  status: InstanceStatus;
}

const statusConfig: Record<InstanceStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-gray-100 text-gray-700' },
  provisioning: { label: 'Provisioning', className: 'bg-blue-100 text-blue-700' },
  starting: { label: 'Starting', className: 'bg-yellow-100 text-yellow-700' },
  running: { label: 'Running', className: 'bg-green-100 text-green-700' },
  stopping: { label: 'Stopping', className: 'bg-yellow-100 text-yellow-700' },
  stopped: { label: 'Stopped', className: 'bg-gray-100 text-gray-700' },
  error: { label: 'Error', className: 'bg-red-100 text-red-700' },
  deprovisioning: { label: 'Removing', className: 'bg-orange-100 text-orange-700' },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        config.className
      )}
    >
      {config.label}
    </span>
  );
}
