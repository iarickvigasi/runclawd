import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DigitalOceanProvider } from '../providers/digitalocean.js';
import { HetznerProvider } from '../providers/hetzner.js';
import type { ServerSpec } from '../providers/interface.js';

// Mock global fetch
vi.stubGlobal('fetch', vi.fn());

const mockSpec: ServerSpec = {
  name: 'test-server',
  region: 'fsn1',
  sshKeyIds: ['123'],
  labels: { managed_by: 'shikigami', user_id: 'u1' },
  userData: '#!/bin/bash\necho hello',
};

function mockFetchResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetch204(): Response {
  return new Response(null, { status: 204 });
}

function mockFetchError(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HetznerProvider', () => {
  let provider: HetznerProvider;

  beforeEach(() => {
    provider = new HetznerProvider('test-token');
    vi.mocked(fetch).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createServer', () => {
    it('maps request to correct Hetzner API call and returns Result', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          server: { id: 42 },
          action: { id: 100, status: 'running' },
        }),
      );

      const result = await provider.createServer(mockSpec);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.jobId).toBe('100');
        expect(result.data.serverId).toBe('42');
        expect(result.data.status).toBe('running');
      }

      const [url, options] = vi.mocked(fetch).mock.calls[0];
      expect(url).toBe('https://api.hetzner.cloud/v1/servers');
      expect(options?.method).toBe('POST');

      const body = JSON.parse(options?.body as string);
      expect(body.name).toBe('test-server');
      expect(body.server_type).toBe('cx22');
      expect(body.location).toBe('fsn1');
      expect(body.user_data).toBe('#!/bin/bash\necho hello');
    });

    it('returns err Result on API error, never throws', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchError('Server limit exceeded', 403),
      );

      const result = await provider.createServer(mockSpec);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('PROVIDER_ERROR');
        expect(result.error.message).toContain('Server limit exceeded');
      }
    });

    it('returns err Result on network error, never throws', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('Connection refused'));

      const result = await provider.createServer(mockSpec);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('PROVIDER_UNREACHABLE');
      }
    });
  });

  describe('getServer', () => {
    it('maps Hetzner status to generic status enum', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          server: {
            id: 42,
            name: 'test-server',
            status: 'running',
            public_net: {
              ipv4: { ip: '1.2.3.4' },
              ipv6: { ip: '2001:db8::1' },
            },
            datacenter: { location: { name: 'fsn1' } },
            created: '2026-01-01T00:00:00+00:00',
          },
        }),
      );

      const result = await provider.getServer('42');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.id).toBe('42');
        expect(result.data.status).toBe('running');
        expect(result.data.ipv4).toBe('1.2.3.4');
        expect(result.data.region).toBe('fsn1');
      }
    });

    it('maps initializing status correctly', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          server: {
            id: 42,
            name: 'test',
            status: 'initializing',
            public_net: { ipv4: { ip: '' }, ipv6: { ip: '' } },
            datacenter: { location: { name: 'fsn1' } },
            created: '2026-01-01T00:00:00+00:00',
          },
        }),
      );

      const result = await provider.getServer('42');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.status).toBe('initializing');
      }
    });

    it('maps unknown Hetzner status to unknown', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          server: {
            id: 42,
            name: 'test',
            status: 'migrating',
            public_net: { ipv4: { ip: '' }, ipv6: { ip: '' } },
            datacenter: { location: { name: 'fsn1' } },
            created: '2026-01-01T00:00:00+00:00',
          },
        }),
      );

      const result = await provider.getServer('42');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.status).toBe('unknown');
      }
    });
  });

  describe('listServers', () => {
    it('passes label_selector filter in query string', async () => {
      vi.mocked(fetch).mockResolvedValue(mockFetchResponse({ servers: [] }));

      await provider.listServers({ managed_by: 'shikigami' });

      const [url] = vi.mocked(fetch).mock.calls[0];
      expect(url).toContain('label_selector=');
      expect(url).toContain('managed_by%3Dshikigami');
    });

    it('returns empty array when no servers match', async () => {
      vi.mocked(fetch).mockResolvedValue(mockFetchResponse({ servers: [] }));

      const result = await provider.listServers();
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual([]);
      }
    });
  });

  describe('deleteServer', () => {
    it('calls correct endpoint and returns job', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          action: { id: 200, status: 'running' },
        }),
      );

      const result = await provider.deleteServer('42');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.serverId).toBe('42');
        expect(result.data.jobId).toBe('200');
      }

      const [url, options] = vi.mocked(fetch).mock.calls[0];
      expect(url).toBe('https://api.hetzner.cloud/v1/servers/42');
      expect(options?.method).toBe('DELETE');
    });
  });

  describe('getJobStatus', () => {
    it('maps action status correctly', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          action: {
            id: 100,
            status: 'success',
            resources: [{ id: 42, type: 'server' }],
          },
        }),
      );

      const result = await provider.getJobStatus('100');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.jobId).toBe('100');
        expect(result.data.serverId).toBe('42');
        expect(result.data.status).toBe('success');
      }
    });
  });

  describe('createSnapshot', () => {
    it('creates snapshot and returns info', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          image: {
            id: 500,
            description: 'test snapshot',
            created: '2026-01-01T00:00:00+00:00',
            image_size: 10.5,
          },
        }),
      );

      const result = await provider.createSnapshot('42', 'test snapshot');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.id).toBe('500');
        expect(result.data.description).toBe('test snapshot');
        expect(result.data.imageSize).toBe(10.5);
      }
    });
  });

  describe('deleteSnapshot', () => {
    it('calls correct endpoint', async () => {
      vi.mocked(fetch).mockResolvedValue(mockFetch204());

      const result = await provider.deleteSnapshot('500');
      expect(result.ok).toBe(true);

      const [url, options] = vi.mocked(fetch).mock.calls[0];
      expect(url).toBe('https://api.hetzner.cloud/v1/images/500');
      expect(options?.method).toBe('DELETE');
    });
  });
});

describe('DigitalOceanProvider', () => {
  let provider: DigitalOceanProvider;

  beforeEach(() => {
    provider = new DigitalOceanProvider('test-token');
    vi.mocked(fetch).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createServer', () => {
    it('maps to DigitalOcean droplet creation API', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          droplet: { id: 100 },
          links: { actions: [{ id: 50, status: 'in-progress' }] },
        }),
      );

      const result = await provider.createServer(mockSpec);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.serverId).toBe('100');
        expect(result.data.jobId).toBe('50');
        expect(result.data.status).toBe('running');
      }

      const [url, options] = vi.mocked(fetch).mock.calls[0];
      expect(url).toBe('https://api.digitalocean.com/v2/droplets');
      expect(options?.method).toBe('POST');

      const body = JSON.parse(options?.body as string);
      expect(body.name).toBe('test-server');
      expect(body.size).toBe('s-2vcpu-4gb');
      expect(body.tags).toContain('managed_by:shikigami');
    });

    it('returns err Result on API error, never throws', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      const result = await provider.createServer(mockSpec);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('PROVIDER_ERROR');
      }
    });
  });

  describe('getServer', () => {
    it('maps DigitalOcean droplet status to generic status enum', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          droplet: {
            id: 100,
            name: 'test-server',
            status: 'active',
            networks: {
              v4: [{ ip_address: '10.0.0.1', type: 'public' }],
              v6: [{ ip_address: '2001:db8::1', type: 'public' }],
            },
            region: { slug: 'ams3' },
            created_at: '2026-01-01T00:00:00Z',
          },
        }),
      );

      const result = await provider.getServer('100');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.status).toBe('running');
        expect(result.data.ipv4).toBe('10.0.0.1');
        expect(result.data.region).toBe('ams3');
      }
    });

    it('maps "new" status to initializing', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          droplet: {
            id: 100,
            name: 'test',
            status: 'new',
            networks: { v4: [], v6: [] },
            region: { slug: 'ams3' },
            created_at: '2026-01-01T00:00:00Z',
          },
        }),
      );

      const result = await provider.getServer('100');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.status).toBe('initializing');
      }
    });
  });

  describe('listServers', () => {
    it('passes tag_name filter in query string', async () => {
      vi.mocked(fetch).mockResolvedValue(mockFetchResponse({ droplets: [] }));

      await provider.listServers({ managed_by: 'shikigami' });

      const [url] = vi.mocked(fetch).mock.calls[0];
      expect(url).toContain('tag_name=');
      expect(url).toContain('managed_by%3Ashikigami');
    });
  });

  describe('deleteServer', () => {
    it('returns success for 204 response', async () => {
      vi.mocked(fetch).mockResolvedValue(mockFetch204());

      const result = await provider.deleteServer('100');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.serverId).toBe('100');
        expect(result.data.status).toBe('success');
      }
    });
  });

  describe('getJobStatus', () => {
    it('maps DigitalOcean action status correctly', async () => {
      vi.mocked(fetch).mockResolvedValue(
        mockFetchResponse({
          action: {
            id: 50,
            status: 'completed',
            resource_id: 100,
            resource_type: 'droplet',
          },
        }),
      );

      const result = await provider.getJobStatus('50');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.status).toBe('success');
        expect(result.data.serverId).toBe('100');
      }
    });
  });
});
