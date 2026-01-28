import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api } from '@/lib/api/client';

const API_URL = 'http://localhost:6001';
const TOKEN = 'test-auth-token';

function mockFetchResponse(data: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: vi.fn().mockResolvedValue(data),
  });
}

describe('API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // --- fetchApi core behavior ---

  describe('fetchApi', () => {
    it('constructs the correct URL from API_URL and path', async () => {
      global.fetch = mockFetchResponse({ data: [] });
      await api.getInstances(TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances`,
        expect.any(Object)
      );
    });

    it('sets the Authorization header with Bearer token', async () => {
      global.fetch = mockFetchResponse({ data: [] });
      await api.getInstances(TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: `Bearer ${TOKEN}`,
          }),
        })
      );
    });

    it('sets Content-Type to application/json', async () => {
      global.fetch = mockFetchResponse({ data: [] });
      await api.getInstances(TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
        })
      );
    });

    it('returns parsed JSON data on success', async () => {
      const responseData = { data: [{ id: '1', name: 'test' }] };
      global.fetch = mockFetchResponse(responseData);
      const result = await api.getInstances(TOKEN);
      expect(result).toEqual(responseData);
    });

    it('throws an error with server message on non-ok response', async () => {
      global.fetch = mockFetchResponse(
        { error: { message: 'Unauthorized' } },
        false,
        401
      );
      await expect(api.getInstances(TOKEN)).rejects.toThrow('Unauthorized');
    });

    it('throws a generic error when server provides no error message', async () => {
      global.fetch = mockFetchResponse({}, false, 500);
      await expect(api.getInstances(TOKEN)).rejects.toThrow('An error occurred');
    });
  });

  // --- Instance methods ---

  describe('instance methods', () => {
    it('getInstances calls GET /api/instances', async () => {
      global.fetch = mockFetchResponse({ data: [] });
      await api.getInstances(TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances`,
        expect.not.objectContaining({ method: expect.any(String) })
      );
    });

    it('getInstance calls GET /api/instances/:id', async () => {
      global.fetch = mockFetchResponse({ data: {} });
      await api.getInstance('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123`,
        expect.not.objectContaining({ method: expect.any(String) })
      );
    });

    it('createInstance calls POST /api/instances with plan in body', async () => {
      global.fetch = mockFetchResponse({ data: {} });
      await api.createInstance('starter', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ plan: 'starter' }),
        })
      );
    });

    it('deleteInstance calls DELETE /api/instances/:id', async () => {
      global.fetch = mockFetchResponse({ data: { message: 'deleted' } });
      await api.deleteInstance('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123`,
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    it('startInstance calls POST /api/instances/:id/start', async () => {
      global.fetch = mockFetchResponse({ data: { message: 'started' } });
      await api.startInstance('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123/start`,
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('stopInstance calls POST /api/instances/:id/stop', async () => {
      global.fetch = mockFetchResponse({ data: { message: 'stopped' } });
      await api.stopInstance('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123/stop`,
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('restartInstance calls POST /api/instances/:id/restart', async () => {
      global.fetch = mockFetchResponse({ data: { message: 'restarted' } });
      await api.restartInstance('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123/restart`,
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('getInstanceMetrics calls GET /api/instances/:id/metrics', async () => {
      global.fetch = mockFetchResponse({ data: { cpu: 50, disk: 30 } });
      await api.getInstanceMetrics('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123/metrics`,
        expect.any(Object)
      );
    });

    it('getInstanceActivity calls GET /api/instances/:id/activity', async () => {
      global.fetch = mockFetchResponse({ data: [] });
      await api.getInstanceActivity('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/instances/inst-123/activity`,
        expect.any(Object)
      );
    });
  });

  // --- Terminal methods ---

  describe('terminal methods', () => {
    it('getTerminalStatus calls GET /api/terminal/:id/status', async () => {
      global.fetch = mockFetchResponse({ data: { available: true } });
      await api.getTerminalStatus('inst-123', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/terminal/inst-123/status`,
        expect.any(Object)
      );
    });
  });

  // --- Billing methods ---

  describe('billing methods', () => {
    it('createCheckout calls POST /api/billing/checkout with plan and URLs in body', async () => {
      global.fetch = mockFetchResponse({ data: { url: 'https://stripe.com/checkout' } });
      await api.createCheckout('pro', 'https://app.com/success', 'https://app.com/cancel', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/billing/checkout`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            plan: 'pro',
            successUrl: 'https://app.com/success',
            cancelUrl: 'https://app.com/cancel',
          }),
        })
      );
    });

    it('createPortalSession calls POST /api/billing/portal with returnUrl in body', async () => {
      global.fetch = mockFetchResponse({ data: { url: 'https://stripe.com/portal' } });
      await api.createPortalSession('https://app.com/billing', TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/billing/portal`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ returnUrl: 'https://app.com/billing' }),
        })
      );
    });

    it('getSubscriptions calls GET /api/billing/subscriptions', async () => {
      global.fetch = mockFetchResponse({ data: [] });
      await api.getSubscriptions(TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/billing/subscriptions`,
        expect.any(Object)
      );
    });

    it('getBillingOverview calls GET /api/billing/overview', async () => {
      global.fetch = mockFetchResponse({
        data: { hasStripeAccount: false, activeSubscriptions: 0, totalInstances: 0, subscriptions: [] },
      });
      await api.getBillingOverview(TOKEN);
      expect(global.fetch).toHaveBeenCalledWith(
        `${API_URL}/api/billing/overview`,
        expect.any(Object)
      );
    });
  });
});
