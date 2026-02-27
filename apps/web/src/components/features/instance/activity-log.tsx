import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ActivityLog as ActivityLogType } from '@clawdbot/types';
import { formatDistanceToNow } from '@/lib/format';

interface ActivityLogProps {
  logs: ActivityLogType[];
}

const actionLabels: Record<string, string> = {
  'instance.created': 'Instance created',
  'instance.started': 'Instance started',
  'instance.stopped': 'Instance stopped',
  'instance.restarted': 'Instance restarted',
  'instance.deleted': 'Instance deleted',
  'instance.provisioned': 'Instance provisioned',
  'instance.error': 'Error occurred',
  'terminal.connected': 'Terminal connected',
  'terminal.disconnected': 'Terminal disconnected',
  'backup.started': 'Backup started',
  'backup.completed': 'Backup completed',
  'backup.failed': 'Backup failed',
};

export function ActivityLog({ logs }: ActivityLogProps) {
  if (logs.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Log</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {logs.map((log) => (
            <div key={log.id} className="flex items-start gap-4 border-b pb-4 last:border-0">
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {actionLabels[log.action] || log.action}
                </p>
                {log.details && (
                  <p className="text-xs text-muted-foreground">
                    {JSON.stringify(log.details)}
                  </p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(log.createdAt))}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
