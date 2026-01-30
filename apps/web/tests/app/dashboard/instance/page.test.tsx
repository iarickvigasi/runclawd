import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/hooks/use-instances', () => ({
  useInstance: vi.fn(),
  useInstanceActivity: vi.fn(() => ({ data: [] })),
  useStartInstance: () => ({ mutate: vi.fn(), isPending: false }),
  useStopInstance: () => ({ mutate: vi.fn(), isPending: false }),
  useRestartInstance: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteInstance: () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

import { useInstance } from '@/lib/hooks/use-instances';
import InstancePage from '@/app/dashboard/instance/page';

const mockUseInstance = useInstance as ReturnType<typeof vi.fn>;
const mockUseSearchParams = vi.fn(() => new URLSearchParams('id=inst_test'));

// Override useSearchParams for this test
vi.mock('next/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/navigation')>();
  return {
    ...actual,
    useSearchParams: () => mockUseSearchParams(),
    useRouter: () => ({
      push: vi.fn(),
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    }),
    usePathname: () => '/dashboard/instance',
  };
});

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('InstancePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSearchParams.mockReturnValue(new URLSearchParams('id=inst_test'));
  });

  it('shows no instance selected when no id', () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    mockUseInstance.mockReturnValue({ data: undefined, isLoading: false, error: null });
    renderWithQuery(<InstancePage />);
    expect(screen.getByText('No instance selected')).toBeInTheDocument();
  });

  it('shows loading spinner when loading', () => {
    mockUseInstance.mockReturnValue({ data: undefined, isLoading: true, error: null });
    renderWithQuery(<InstancePage />);
    expect(document.querySelector('[data-testid="icon-Loader2"]')).toBeInTheDocument();
  });

  it('shows not found on error', () => {
    mockUseInstance.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Not found'),
    });
    renderWithQuery(<InstancePage />);
    expect(screen.getByText('Instance not found')).toBeInTheDocument();
  });

  it('renders instance details when loaded', () => {
    mockUseInstance.mockReturnValue({
      data: {
        id: 'inst_test',
        customerId: 'cust_xyz',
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
        userId: 'user_1',
      },
      isLoading: false,
      error: null,
    });
    renderWithQuery(<InstancePage />);
    expect(screen.getByText('Instance Details')).toBeInTheDocument();
    expect(screen.getByText('Customer ID: cust_xyz')).toBeInTheDocument();
  });

  it('renders actions panel', () => {
    mockUseInstance.mockReturnValue({
      data: {
        id: 'inst_test',
        customerId: 'cust_xyz',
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
        userId: 'user_1',
      },
      isLoading: false,
      error: null,
    });
    renderWithQuery(<InstancePage />);
    expect(screen.getByText('Actions')).toBeInTheDocument();
  });
});
