import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { InstanceCard } from '@/components/features/instance/instance-card';
import type { Instance } from '@clawdbot/types';

function createInstance(overrides: Partial<Instance> = {}): Instance {
  return {
    id: 'inst_test',
    userId: 'user_1',
    customerId: 'cust_test123',
    plan: 'starter',
    status: 'running',
    serverId: '123',
    volumeId: '456',
    serverIp: '1.2.3.4',
    sshPrivateKey: 'encrypted-key',
    openclawToken: null,
    dashboardUrl: null,
    provisionedAt: new Date('2024-01-01'),
    errorMessage: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  };
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('InstanceCard', () => {
  it('renders customer ID', () => {
    renderWithQuery(<InstanceCard instance={createInstance()} />);
    expect(screen.getByText('cust_test123')).toBeInTheDocument();
  });

  it('renders plan name', () => {
    renderWithQuery(<InstanceCard instance={createInstance()} />);
    expect(screen.getByText('Plan: starter')).toBeInTheDocument();
  });

  it('shows Dashboard button when dashboardUrl is present', () => {
    renderWithQuery(
      <InstanceCard
        instance={createInstance({ dashboardUrl: 'http://1.2.3.4:18789/#token=test' })}
      />
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('shows Stop button when running', () => {
    renderWithQuery(<InstanceCard instance={createInstance({ status: 'running' })} />);
    expect(screen.getByText('Stop')).toBeInTheDocument();
  });

  it('shows Start button when stopped', () => {
    renderWithQuery(<InstanceCard instance={createInstance({ status: 'stopped' })} />);
    expect(screen.getByText('Start')).toBeInTheDocument();
  });

  it('does not show Dashboard button when dashboardUrl is absent', () => {
    renderWithQuery(<InstanceCard instance={createInstance({ status: 'stopped' })} />);
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('shows provisioning message', () => {
    renderWithQuery(<InstanceCard instance={createInstance({ status: 'provisioning' })} />);
    expect(screen.getByText('Setting up your bot...')).toBeInTheDocument();
  });

  it('shows starting message', () => {
    renderWithQuery(<InstanceCard instance={createInstance({ status: 'starting' })} />);
    expect(screen.getByText('Starting bot...')).toBeInTheDocument();
  });

  it('shows error message when in error state', () => {
    renderWithQuery(
      <InstanceCard instance={createInstance({ status: 'error', errorMessage: 'Server failed' })} />
    );
    expect(screen.getByText('Server failed')).toBeInTheDocument();
  });

  it('links to instance details page', () => {
    renderWithQuery(<InstanceCard instance={createInstance()} />);
    const links = screen.getAllByRole('link');
    const detailsLink = links.find((l) => l.getAttribute('href')?.includes('/dashboard/instance'));
    expect(detailsLink).toBeDefined();
  });
});
