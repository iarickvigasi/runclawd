import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { InstanceActions } from '@/components/features/instance/instance-actions';
import type { Instance } from '@clawdbot/types';

function createInstance(overrides: Partial<Instance> = {}): Instance {
  return {
    id: 'inst_test',
    userId: 'user_1',
    customerId: 'cust_test',
    plan: 'starter',
    status: 'running',
    serverId: '123',
    volumeId: '456',
    serverIp: '1.2.3.4',
    sshPrivateKey: 'encrypted-key',
    openclawToken: null,
    dashboardUrl: null,
    provisionedAt: new Date(),
    errorMessage: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('InstanceActions', () => {
  it('shows Restart, Stop when running', () => {
    renderWithQuery(<InstanceActions instance={createInstance({ status: 'running' })} />);
    expect(screen.getByText('Restart')).toBeInTheDocument();
    expect(screen.getByText('Stop')).toBeInTheDocument();
  });

  it('shows Start when stopped', () => {
    renderWithQuery(<InstanceActions instance={createInstance({ status: 'stopped' })} />);
    expect(screen.getByText('Start')).toBeInTheDocument();
  });

  it('does not show Start when running', () => {
    renderWithQuery(<InstanceActions instance={createInstance({ status: 'running' })} />);
    expect(screen.queryByText('Start')).not.toBeInTheDocument();
  });

  it('does not show Stop/Restart when stopped', () => {
    renderWithQuery(<InstanceActions instance={createInstance({ status: 'stopped' })} />);
    expect(screen.queryByText('Stop')).not.toBeInTheDocument();
    expect(screen.queryByText('Restart')).not.toBeInTheDocument();
  });

  it('always shows Delete Instance button', () => {
    renderWithQuery(<InstanceActions instance={createInstance()} />);
    expect(screen.getByText('Delete Instance')).toBeInTheDocument();
  });

  it('disables delete when deprovisioning', () => {
    renderWithQuery(<InstanceActions instance={createInstance({ status: 'deprovisioning' })} />);
    const deleteBtn = screen.getByText('Delete Instance');
    expect(deleteBtn.closest('button')).toBeDisabled();
  });

  it('opens delete confirmation dialog', () => {
    renderWithQuery(<InstanceActions instance={createInstance()} />);
    fireEvent.click(screen.getByText('Delete Instance'));
    expect(screen.getByText('Are you sure you want to delete this instance?')).toBeInTheDocument();
  });

  it('cancel closes delete dialog', () => {
    renderWithQuery(<InstanceActions instance={createInstance()} />);
    fireEvent.click(screen.getByText('Delete Instance'));
    fireEvent.click(screen.getByText('Cancel'));
    expect(
      screen.queryByText('Are you sure you want to delete this instance?')
    ).not.toBeInTheDocument();
  });

  it('shows Open Dashboard button when dashboardUrl is present', () => {
    const instanceWithDashboard = createInstance({
      status: 'running',
      dashboardUrl: 'http://1.2.3.4:18789/#token=abc123',
    });
    renderWithQuery(<InstanceActions instance={instanceWithDashboard} />);
    expect(screen.getByText('Open Dashboard')).toBeInTheDocument();
  });

  it('shows Copy Dashboard URL button when dashboardUrl is present', () => {
    const instanceWithDashboard = createInstance({
      status: 'running',
      dashboardUrl: 'http://1.2.3.4:18789/#token=abc123',
    });
    renderWithQuery(<InstanceActions instance={instanceWithDashboard} />);
    expect(screen.getByText('Copy Dashboard URL')).toBeInTheDocument();
  });

  it('does not show dashboard buttons when dashboardUrl is null', () => {
    renderWithQuery(<InstanceActions instance={createInstance({ status: 'running' })} />);
    expect(screen.queryByText('Open Dashboard')).not.toBeInTheDocument();
    expect(screen.queryByText('Copy Dashboard URL')).not.toBeInTheDocument();
  });

  it('shows Actions card title', () => {
    renderWithQuery(<InstanceActions instance={createInstance()} />);
    expect(screen.getByText('Actions')).toBeInTheDocument();
  });
});
