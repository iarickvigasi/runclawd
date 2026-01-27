import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/features/instance/status-badge';
import type { Instance } from '@clawdbot/types';
import { ArrowLeft } from 'lucide-react';

interface TerminalHeaderProps {
  instance: Instance;
}

export function TerminalHeader({ instance }: TerminalHeaderProps) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Link href={`/dashboard/instance?id=${instance.id}`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-lg font-semibold">Terminal: {instance.customerId}</h1>
        </div>
      </div>
      <StatusBadge status={instance.status} />
    </div>
  );
}
