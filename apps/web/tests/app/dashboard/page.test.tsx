import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock the hooks
vi.mock('@/lib/hooks/use-instances', () => ({
  useInstances: vi.fn(),
  useStartInstance: () => ({ mutate: vi.fn(), isPending: false }),
  useStopInstance: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/hooks/use-billing', () => ({
  useCreateCheckout: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useInstances } from '@/lib/hooks/use-instances';
import DashboardPage from '@/app/dashboard/page';

const mockUseInstances = useInstances as ReturnType<typeof vi.fn>;

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading spinner when loading', () => {
    mockUseInstances.mockReturnValue({ isLoading: true, data: undefined, error: null });
    renderWithQuery(<DashboardPage />);
    expect(document.querySelector('[data-testid="icon-Loader2"]')).toBeInTheDocument();
  });

  it('shows error message on error', () => {
    mockUseInstances.mockReturnValue({
      isLoading: false,
      data: undefined,
      error: new Error('Failed'),
    });
    renderWithQuery(<DashboardPage />);
    expect(screen.getByText('Failed to load instances')).toBeInTheDocument();
  });

  it('shows empty state when no instances', () => {
    mockUseInstances.mockReturnValue({ isLoading: false, data: [], error: null });
    renderWithQuery(<DashboardPage />);
    expect(screen.getByText('No instances yet')).toBeInTheDocument();
    expect(screen.getByText('Create Instance')).toBeInTheDocument();
  });

  it('shows instance cards when instances exist', () => {
    mockUseInstances.mockReturnValue({
      isLoading: false,
      data: [
        {
          id: 'inst_1',
          customerId: 'cust_123',
          plan: 'starter',
          status: 'running',
          serverId: '1',
          volumeId: '1',
          serverIp: null,
          tailscaleIp: null,
          provisionedAt: null,
          errorMessage: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          userId: 'user_1',
        },
      ],
      error: null,
    });
    renderWithQuery(<DashboardPage />);
    expect(screen.getByText('Your Instances')).toBeInTheDocument();
    expect(screen.getByText('cust_123')).toBeInTheDocument();
  });

  it('shows Create Instance button with instances', () => {
    mockUseInstances.mockReturnValue({
      isLoading: false,
      data: [
        {
          id: 'inst_1',
          customerId: 'cust_1',
          plan: 'starter',
          status: 'running',
          serverId: '1',
          volumeId: '1',
          serverIp: null,
          tailscaleIp: null,
          provisionedAt: null,
          errorMessage: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          userId: 'user_1',
        },
      ],
      error: null,
    });
    renderWithQuery(<DashboardPage />);
    expect(screen.getByText('Create Instance')).toBeInTheDocument();
  });
});
