import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkCombinedHealth,
  checkGatewayHealth,
  checkVpsHealth,
} from '../openclaw/health.js';
import type { GatewayConfig } from '../openclaw/interface.js';

const mockConfig: GatewayConfig = {
  gatewayUrl: 'http://10.0.0.1:18789',
  authToken: 'test-token-123',
};

describe('checkGatewayHealth', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns reachable true when gateway /health responds', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ version: 'v2026.2.14', uptime: 7200 }), {
        status: 200,
      }),
    );

    const result = await checkGatewayHealth(mockConfig, 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reachable).toBe(true);
      expect(result.data.gatewayVersion).toBe('v2026.2.14');
      expect(result.data.uptime).toBe(7200);
    }
  });

  it('returns reachable false when gateway is unreachable', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));

    const result = await checkGatewayHealth(mockConfig, 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reachable).toBe(false);
    }
  });

  it('returns reachable false on timeout', async () => {
    const abortError = new DOMException(
      'The operation was aborted',
      'AbortError',
    );
    vi.mocked(fetch).mockRejectedValue(abortError);

    const result = await checkGatewayHealth(mockConfig, 100);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reachable).toBe(false);
    }
  });
});

describe('checkVpsHealth', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns reachable true when VPS IP responds', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('', { status: 200 }));

    const result = await checkVpsHealth('10.0.0.1', 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reachable).toBe(true);
      expect(result.data.ipv4).toBe('10.0.0.1');
      expect(result.data.status).toBe('running');
    }
  });

  it('returns reachable false when VPS IP is unreachable', async () => {
    const abortError = new DOMException(
      'The operation was aborted',
      'AbortError',
    );
    vi.mocked(fetch).mockRejectedValue(abortError);

    const result = await checkVpsHealth('10.0.0.99', 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reachable).toBe(false);
      expect(result.data.ipv4).toBe('10.0.0.99');
      expect(result.data.status).toBe('unknown');
    }
  });

  it('returns reachable true on connection refused (VPS is up but no HTTP server)', async () => {
    const connRefused = new TypeError('fetch failed');
    connRefused.message = 'fetch failed: ECONNREFUSED';
    vi.mocked(fetch).mockRejectedValue(connRefused);

    const result = await checkVpsHealth('10.0.0.1', 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reachable).toBe(true);
      expect(result.data.status).toBe('running');
    }
  });
});

describe('checkCombinedHealth', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('runs both health checks in parallel and returns combined result', async () => {
    const fetchCalls: string[] = [];

    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url;
      fetchCalls.push(url);

      if (url.includes('/health') && !url.includes('10.0.0.1:18789')) {
        // VPS HEAD request
        return new Response('', { status: 200 });
      }

      // Gateway health endpoint
      return new Response(
        JSON.stringify({ version: 'v2026.2.14', uptime: 3600 }),
        { status: 200 },
      );
    });

    const result = await checkCombinedHealth(mockConfig, '10.0.0.1', 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.vps.reachable).toBe(true);
      expect(result.data.gateway.reachable).toBe(true);
    }

    // Verify both checks were initiated (parallel execution via Promise.all)
    expect(fetchCalls.length).toBeGreaterThanOrEqual(2);
  });
});
