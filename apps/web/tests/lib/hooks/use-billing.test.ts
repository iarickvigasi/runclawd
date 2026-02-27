import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import {
  useBillingOverview,
  useCreateCheckout,
  useCreatePortalSession,
} from '@/lib/hooks/use-billing';

vi.mock('@/lib/api/client', () => ({
  api: {
    getBillingOverview: vi.fn(),
    createCheckout: vi.fn(),
    createPortalSession: vi.fn(),
    admin: {},
  },
}));

import { api } from '@/lib/api/client';

const mockApi = api as unknown as { [K in keyof typeof api]: ReturnType<typeof vi.fn> };

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  Wrapper.displayName = 'QueryWrapper';
  return Wrapper;
}

describe('useBillingOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches billing overview', async () => {
    const overview = {
      hasStripeAccount: true,
      activeSubscriptions: 1,
      totalInstances: 1,
      subscriptions: [],
    };
    mockApi.getBillingOverview.mockResolvedValue({ success: true, data: overview });

    const { result } = renderHook(() => useBillingOverview(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(overview);
    expect(mockApi.getBillingOverview).toHaveBeenCalledWith('mock_token');
  });

  it('handles error state', async () => {
    mockApi.getBillingOverview.mockRejectedValue(new Error('Failed'));

    const { result } = renderHook(() => useBillingOverview(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useCreateCheckout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock window.location
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost:6100', href: '' },
      writable: true,
    });
  });

  it('creates checkout session with plan', async () => {
    mockApi.createCheckout.mockResolvedValue({
      success: true,
      data: { url: 'https://checkout.stripe.com/test', sessionId: 'cs_test' },
    });

    const { result } = renderHook(() => useCreateCheckout(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('starter' as any);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.createCheckout).toHaveBeenCalledWith(
      'starter',
      'http://localhost:6100/deploy/progress?checkout=success&plan=starter',
      'http://localhost:6100/deploy?checkout=canceled',
      'mock_token'
    );
  });

  it('redirects to checkout URL on success', async () => {
    mockApi.createCheckout.mockResolvedValue({
      success: true,
      data: { url: 'https://checkout.stripe.com/session', sessionId: 'cs_test' },
    });

    const { result } = renderHook(() => useCreateCheckout(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('pro' as any);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(window.location.href).toBe('https://checkout.stripe.com/session');
  });
});

describe('useCreatePortalSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost:6100', href: '' },
      writable: true,
    });
  });

  it('creates portal session', async () => {
    mockApi.createPortalSession.mockResolvedValue({
      success: true,
      data: { url: 'https://billing.stripe.com/portal' },
    });

    const { result } = renderHook(() => useCreatePortalSession(), {
      wrapper: createWrapper(),
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.createPortalSession).toHaveBeenCalledWith(
      'http://localhost:6100/dashboard/billing',
      'mock_token'
    );
  });

  it('redirects to portal URL on success', async () => {
    mockApi.createPortalSession.mockResolvedValue({
      success: true,
      data: { url: 'https://billing.stripe.com/portal_session' },
    });

    const { result } = renderHook(() => useCreatePortalSession(), {
      wrapper: createWrapper(),
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(window.location.href).toBe('https://billing.stripe.com/portal_session');
  });
});
