import type {
  ApiResponse,
  Instance,
  Subscription,
  ActivityLog,
  ProvisioningProgress,
} from '@clawdbot/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface FetchOptions extends RequestInit {
  token?: string;
}

async function fetchApi<T>(path: string, options: FetchOptions = {}): Promise<ApiResponse<T>> {
  const { token, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...fetchOptions,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || 'An error occurred');
  }

  return data;
}

export const api = {
  // Instances
  getInstances: (token: string) => fetchApi<Instance[]>('/api/instances', { token }),

  getInstance: (id: string, token: string) => fetchApi<Instance>(`/api/instances/${id}`, { token }),

  createInstance: (plan: string, token: string) =>
    fetchApi<Instance>('/api/instances', {
      method: 'POST',
      body: JSON.stringify({ plan }),
      token,
    }),

  deleteInstance: (id: string, token: string) =>
    fetchApi<{ message: string }>(`/api/instances/${id}`, {
      method: 'DELETE',
      token,
    }),

  retryInstance: (id: string, token: string) =>
    fetchApi<{ message: string }>(`/api/instances/${id}/retry`, {
      method: 'POST',
      token,
    }),

  startInstance: (id: string, token: string) =>
    fetchApi<{ message: string }>(`/api/instances/${id}/start`, {
      method: 'POST',
      token,
    }),

  stopInstance: (id: string, token: string) =>
    fetchApi<{ message: string }>(`/api/instances/${id}/stop`, {
      method: 'POST',
      token,
    }),

  restartInstance: (id: string, token: string) =>
    fetchApi<{ message: string }>(`/api/instances/${id}/restart`, {
      method: 'POST',
      token,
    }),

  getInstanceMetrics: (id: string, token: string) =>
    fetchApi<{ cpu: unknown; disk: unknown } | null>(`/api/instances/${id}/metrics`, { token }),

  getInstanceActivity: (id: string, token: string) =>
    fetchApi<ActivityLog[]>(`/api/instances/${id}/activity`, { token }),

  // Terminal
  getTerminalStatus: (id: string, token: string) =>
    fetchApi<{ available: boolean; connected: boolean; instanceStatus: string }>(
      `/api/terminal/${id}/status`,
      { token }
    ),

  // Provisioning
  getProvisionStatus: (id: string, token: string) =>
    fetchApi<ProvisioningProgress>(`/api/instances/${id}/provision-status`, { token }),

  // Billing
  createCheckout: (plan: string, successUrl: string, cancelUrl: string, token: string) =>
    fetchApi<{ url: string; sessionId: string }>('/api/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan, successUrl, cancelUrl }),
      token,
    }),

  verifyCheckout: (sessionId: string, token: string) =>
    fetchApi<Instance>('/api/billing/verify-checkout', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
      token,
    }),

  createPortalSession: (returnUrl: string, token: string) =>
    fetchApi<{ url: string }>('/api/billing/portal', {
      method: 'POST',
      body: JSON.stringify({ returnUrl }),
      token,
    }),

  getSubscriptions: (token: string) =>
    fetchApi<Subscription[]>('/api/billing/subscriptions', { token }),

  getBillingOverview: (token: string) =>
    fetchApi<{
      hasStripeAccount: boolean;
      activeSubscriptions: number;
      totalInstances: number;
      subscriptions: Subscription[];
    }>('/api/billing/overview', { token }),

  // Admin (dev only, no auth)
  admin: {
    listServers: () => fetchApi<unknown>('/api/admin/hetzner/servers'),
    getServer: (id: string) => fetchApi<unknown>(`/api/admin/hetzner/servers/${id}`),
    createServer: (body: { name: string; plan?: string; location?: string; customerId: string }) =>
      fetchApi<unknown>('/api/admin/hetzner/servers', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    deleteServer: (id: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/servers/${id}`, { method: 'DELETE' }),
    powerOnServer: (id: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/servers/${id}/poweron`, { method: 'POST' }),
    powerOffServer: (id: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/servers/${id}/poweroff`, { method: 'POST' }),
    rebootServer: (id: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/servers/${id}/reboot`, { method: 'POST' }),
    getServerMetrics: (id: string, type: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/servers/${id}/metrics?type=${type}`),
    listVolumes: () => fetchApi<unknown>('/api/admin/hetzner/volumes'),
    getVolume: (id: string) => fetchApi<unknown>(`/api/admin/hetzner/volumes/${id}`),
    createVolume: (body: { name: string; size: number; serverId: number }) =>
      fetchApi<unknown>('/api/admin/hetzner/volumes', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    deleteVolume: (id: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/volumes/${id}`, { method: 'DELETE' }),
    detachVolume: (id: string) =>
      fetchApi<unknown>(`/api/admin/hetzner/volumes/${id}/detach`, { method: 'POST' }),
  },
};
