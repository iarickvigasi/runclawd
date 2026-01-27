import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { InstanceDetails } from '@/components/features/instance/instance-details';
import type { Instance } from '@clawdbot/types';

function createInstance(overrides: Partial<Instance> = {}): Instance {
  return {
    id: 'inst_test',
    userId: 'user_1',
    customerId: 'cust_abc123',
    plan: 'starter',
    status: 'running',
    serverId: '123',
    volumeId: '456',
    serverIp: '1.2.3.4',
    tailscaleIp: '100.64.0.1',
    provisionedAt: new Date('2024-06-15'),
    errorMessage: null,
    createdAt: new Date('2024-06-01'),
    updatedAt: new Date('2024-06-15'),
    ...overrides,
  };
}

describe('InstanceDetails', () => {
  it('renders customer ID', () => {
    render(<InstanceDetails instance={createInstance()} />);
    expect(screen.getByText('cust_abc123')).toBeInTheDocument();
  });

  it('renders plan name', () => {
    render(<InstanceDetails instance={createInstance()} />);
    expect(screen.getByText('Starter')).toBeInTheDocument();
  });

  it('renders server IP', () => {
    render(<InstanceDetails instance={createInstance()} />);
    expect(screen.getByText('1.2.3.4')).toBeInTheDocument();
  });

  it('renders tailscale IP', () => {
    render(<InstanceDetails instance={createInstance()} />);
    expect(screen.getByText('100.64.0.1')).toBeInTheDocument();
  });

  it('shows "Not assigned" when no server IP', () => {
    render(<InstanceDetails instance={createInstance({ serverIp: null })} />);
    expect(screen.getByText('Not assigned')).toBeInTheDocument();
  });

  it('shows "Not connected" when no tailscale IP', () => {
    render(<InstanceDetails instance={createInstance({ tailscaleIp: null })} />);
    expect(screen.getByText('Not connected')).toBeInTheDocument();
  });

  it('shows "Not yet" when not provisioned', () => {
    render(<InstanceDetails instance={createInstance({ provisionedAt: null })} />);
    expect(screen.getByText('Not yet')).toBeInTheDocument();
  });

  it('shows resource limits for plan', () => {
    render(<InstanceDetails instance={createInstance()} />);
    expect(screen.getByText('2 vCPU')).toBeInTheDocument();
    expect(screen.getByText('4 GB')).toBeInTheDocument();
    expect(screen.getByText('40 GB')).toBeInTheDocument();
  });

  it('shows error message when present', () => {
    render(
      <InstanceDetails
        instance={createInstance({ errorMessage: 'Provisioning failed' })}
      />
    );
    expect(screen.getByText('Provisioning failed')).toBeInTheDocument();
  });

  it('does not show error section when no error', () => {
    render(<InstanceDetails instance={createInstance()} />);
    expect(screen.queryByText('Error')).not.toBeInTheDocument();
  });
});
