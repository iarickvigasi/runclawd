import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { ActivityLog } from '@/components/features/instance/activity-log';
import type { ActivityLog as ActivityLogType } from '@clawdbot/types';

// Mock the format module
vi.mock('@/lib/format', () => ({
  formatDistanceToNow: vi.fn(() => '5m ago'),
}));

function createLog(overrides: Partial<ActivityLogType> = {}): ActivityLogType {
  return {
    id: 'log_1',
    instanceId: 'inst_1',
    userId: 'user_1',
    action: 'instance.created',
    details: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe('ActivityLog', () => {
  it('returns null for empty logs', () => {
    const { container } = render(<ActivityLog logs={[]} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders Activity Log title', () => {
    render(<ActivityLog logs={[createLog()]} />);
    expect(screen.getByText('Activity Log')).toBeInTheDocument();
  });

  it('maps action labels correctly', () => {
    const actions = [
      { action: 'instance.created', label: 'Instance created' },
      { action: 'instance.started', label: 'Instance started' },
      { action: 'instance.stopped', label: 'Instance stopped' },
      { action: 'terminal.connected', label: 'Terminal connected' },
      { action: 'backup.completed', label: 'Backup completed' },
      { action: 'backup.failed', label: 'Backup failed' },
    ] as const;

    for (const { action, label } of actions) {
      const { unmount } = render(
        <ActivityLog logs={[createLog({ action: action as any })]} />
      );
      expect(screen.getByText(label)).toBeInTheDocument();
      unmount();
    }
  });

  it('falls back to raw action when no label mapping', () => {
    render(
      <ActivityLog logs={[createLog({ action: 'unknown.action' as any })]} />
    );
    expect(screen.getByText('unknown.action')).toBeInTheDocument();
  });

  it('shows JSON details when present', () => {
    render(
      <ActivityLog
        logs={[createLog({ details: { serverId: '123' } })]}
      />
    );
    expect(screen.getByText('{"serverId":"123"}')).toBeInTheDocument();
  });

  it('shows formatted time', () => {
    render(<ActivityLog logs={[createLog()]} />);
    expect(screen.getByText('5m ago')).toBeInTheDocument();
  });

  it('renders multiple logs', () => {
    render(
      <ActivityLog
        logs={[
          createLog({ id: 'log_1', action: 'instance.created' }),
          createLog({ id: 'log_2', action: 'instance.started' }),
        ]}
      />
    );
    expect(screen.getByText('Instance created')).toBeInTheDocument();
    expect(screen.getByText('Instance started')).toBeInTheDocument();
  });
});
