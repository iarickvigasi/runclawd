import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/hooks/use-billing', () => ({
  useBillingOverview: vi.fn(),
  useCreatePortalSession: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useBillingOverview } from '@/lib/hooks/use-billing';
import BillingPage from '@/app/dashboard/billing/page';

const mockUseBillingOverview = useBillingOverview as ReturnType<typeof vi.fn>;

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

describe('BillingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading spinner when loading', () => {
    mockUseBillingOverview.mockReturnValue({ data: undefined, isLoading: true });
    renderWithQuery(<BillingPage />);
    expect(document.querySelector('[data-testid="icon-Loader2"]')).toBeInTheDocument();
  });

  it('renders billing heading', () => {
    mockUseBillingOverview.mockReturnValue({ data: undefined, isLoading: false });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Billing')).toBeInTheDocument();
  });

  it('renders stat cards', () => {
    mockUseBillingOverview.mockReturnValue({
      data: {
        hasStripeAccount: true,
        activeSubscriptions: 2,
        totalInstances: 3,
        subscriptions: [],
      },
      isLoading: false,
    });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Active Subscriptions')).toBeInTheDocument();
    expect(screen.getByText('Total Instances')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('shows Connected payment status when stripe account exists', () => {
    mockUseBillingOverview.mockReturnValue({
      data: {
        hasStripeAccount: true,
        activeSubscriptions: 0,
        totalInstances: 0,
        subscriptions: [],
      },
      isLoading: false,
    });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Connected')).toBeInTheDocument();
  });

  it('shows Not set payment status when no stripe account', () => {
    mockUseBillingOverview.mockReturnValue({
      data: {
        hasStripeAccount: false,
        activeSubscriptions: 0,
        totalInstances: 0,
        subscriptions: [],
      },
      isLoading: false,
    });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Not set')).toBeInTheDocument();
  });

  it('shows Open Billing Portal button when stripe connected', () => {
    mockUseBillingOverview.mockReturnValue({
      data: {
        hasStripeAccount: true,
        activeSubscriptions: 0,
        totalInstances: 0,
        subscriptions: [],
      },
      isLoading: false,
    });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Open Billing Portal')).toBeInTheDocument();
  });

  it('shows setup message when no stripe account', () => {
    mockUseBillingOverview.mockReturnValue({
      data: {
        hasStripeAccount: false,
        activeSubscriptions: 0,
        totalInstances: 0,
        subscriptions: [],
      },
      isLoading: false,
    });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Create an instance to set up billing.')).toBeInTheDocument();
  });

  it('renders subscription history when subscriptions exist', () => {
    mockUseBillingOverview.mockReturnValue({
      data: {
        hasStripeAccount: true,
        activeSubscriptions: 1,
        totalInstances: 1,
        subscriptions: [
          {
            id: 'sub_1',
            status: 'active',
            currentPeriodStart: new Date('2024-01-01'),
            currentPeriodEnd: new Date('2024-02-01'),
          },
        ],
      },
      isLoading: false,
    });
    renderWithQuery(<BillingPage />);
    expect(screen.getByText('Subscription History')).toBeInTheDocument();
    expect(screen.getByText('active')).toBeInTheDocument();
  });
});
