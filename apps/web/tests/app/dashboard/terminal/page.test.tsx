import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/hooks/use-instances', () => ({
  useInstance: vi.fn(),
}));

vi.mock('@xterm/xterm/css/xterm.css', () => ({}));

import { useInstance } from '@/lib/hooks/use-instances';
import TerminalPage from '@/app/dashboard/terminal/page';

const mockUseInstance = useInstance as ReturnType<typeof vi.fn>;
const mockUseSearchParams = vi.fn(() => new URLSearchParams('id=inst_test'));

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
    usePathname: () => '/dashboard/terminal',
  };
});

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

describe('TerminalPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSearchParams.mockReturnValue(new URLSearchParams('id=inst_test'));
  });

  it('shows no instance selected when no id', () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    mockUseInstance.mockReturnValue({ data: undefined, isLoading: false, error: null });
    renderWithQuery(<TerminalPage />);
    expect(screen.getByText('No instance selected')).toBeInTheDocument();
  });

  it('shows loading spinner when loading', () => {
    mockUseInstance.mockReturnValue({ data: undefined, isLoading: true, error: null });
    renderWithQuery(<TerminalPage />);
    expect(document.querySelector('[data-testid="icon-Loader2"]')).toBeInTheDocument();
  });

  it('shows not found on error', () => {
    mockUseInstance.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Not found'),
    });
    renderWithQuery(<TerminalPage />);
    expect(screen.getByText('Instance not found')).toBeInTheDocument();
  });

  it('shows not running message when instance is stopped', () => {
    mockUseInstance.mockReturnValue({
      data: {
        id: 'inst_test',
        customerId: 'cust_test',
        plan: 'starter',
        status: 'stopped',
        serverId: '123',
        volumeId: '456',
        serverIp: null,
        tailscaleIp: null,
        provisionedAt: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: 'user_1',
      },
      isLoading: false,
      error: null,
    });
    renderWithQuery(<TerminalPage />);
    expect(
      screen.getByText('Instance is not running. Start the instance to access the terminal.')
    ).toBeInTheDocument();
  });

  it('renders terminal when instance is running', () => {
    mockUseInstance.mockReturnValue({
      data: {
        id: 'inst_test',
        customerId: 'cust_test',
        plan: 'starter',
        status: 'running',
        serverId: '123',
        volumeId: '456',
        serverIp: '1.2.3.4',
        tailscaleIp: '100.64.0.1',
        provisionedAt: new Date(),
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: 'user_1',
      },
      isLoading: false,
      error: null,
    });
    renderWithQuery(<TerminalPage />);
    // Terminal header should be visible
    expect(screen.getByText('Terminal: cust_test')).toBeInTheDocument();
  });
});
