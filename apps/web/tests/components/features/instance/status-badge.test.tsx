import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { StatusBadge } from '@/components/features/instance/status-badge';
import type { InstanceStatus } from '@clawdbot/types';

const statuses: Array<{ status: InstanceStatus; label: string }> = [
  { status: 'pending', label: 'Pending' },
  { status: 'provisioning', label: 'Provisioning' },
  { status: 'starting', label: 'Starting' },
  { status: 'running', label: 'Running' },
  { status: 'stopping', label: 'Stopping' },
  { status: 'stopped', label: 'Stopped' },
  { status: 'error', label: 'Error' },
  { status: 'deprovisioning', label: 'Removing' },
];

describe('StatusBadge', () => {
  statuses.forEach(({ status, label }) => {
    it(`renders "${label}" for status "${status}"`, () => {
      render(<StatusBadge status={status} />);
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });
});
