import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { TerminalHeader } from '@/components/features/terminal/terminal-header';
import type { Instance } from '@clawdbot/types';

const instance: Instance = {
  id: 'inst_test',
  userId: 'user_1',
  customerId: 'cust_abc123',
  plan: 'starter',
  status: 'running',
  serverId: '123',
  volumeId: '456',
  serverIp: '1.2.3.4',
  sshPrivateKey: 'encrypted-key',
  provisionedAt: new Date(),
  errorMessage: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('TerminalHeader', () => {
  it('renders back link to instance page', () => {
    render(<TerminalHeader instance={instance} />);
    const backLink = screen.getByText('Back').closest('a');
    expect(backLink?.getAttribute('href')).toContain('/dashboard/instance?id=inst_test');
  });

  it('shows customer ID in title', () => {
    render(<TerminalHeader instance={instance} />);
    expect(screen.getByText('Terminal: cust_abc123')).toBeInTheDocument();
  });

  it('renders status badge', () => {
    render(<TerminalHeader instance={instance} />);
    expect(screen.getByText('Running')).toBeInTheDocument();
  });
});
