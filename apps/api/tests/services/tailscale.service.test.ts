import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { TailscaleService } from '../../src/services/tailscale.service.js';

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('TailscaleService', () => {
  let service: TailscaleService;

  const TEST_API_KEY = 'tskey-api-test123';
  const TEST_TAILNET = 'test-tailnet.ts.net';

  beforeEach(() => {
    service = new TailscaleService({
      apiKey: TEST_API_KEY,
      tailnet: TEST_TAILNET,
    });
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('request (private, tested via public methods)', () => {
    it('sends Basic auth header with base64-encoded apiKey', async () => {
      const mockAuthKey = {
        id: 'key-1',
        key: 'tskey-auth-abc',
        description: 'test',
        created: '2024-01-01T00:00:00Z',
        expires: '2024-01-02T00:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAuthKey),
      });

      await service.createAuthKey({ description: 'test' });

      const expectedBase64 = Buffer.from(`${TEST_API_KEY}:`).toString('base64');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: {
            Authorization: `Basic ${expectedBase64}`,
            'Content-Type': 'application/json',
          },
        })
      );
    });

    it('throws ServiceUnavailableError on API error with JSON message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: () => Promise.resolve({ message: 'Invalid API key' }),
      });

      await expect(
        service.listDevices()
      ).rejects.toThrow('Tailscale API error: Invalid API key');
    });

    it('throws ServiceUnavailableError with statusText when JSON has no message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Internal Server Error',
        json: () => Promise.resolve({}),
      });

      await expect(
        service.listDevices()
      ).rejects.toThrow('Tailscale API error: Internal Server Error');
    });

    it('throws ServiceUnavailableError with statusText when JSON parsing fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Gateway',
        json: () => Promise.reject(new Error('not json')),
      });

      await expect(
        service.listDevices()
      ).rejects.toThrow('Tailscale API error: Bad Gateway');
    });
  });

  describe('createAuthKey', () => {
    it('sends POST to correct URL with body', async () => {
      const mockAuthKey = {
        id: 'key-1',
        key: 'tskey-auth-abc',
        description: 'instance-123',
        created: '2024-01-01T00:00:00Z',
        expires: '2024-01-02T00:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAuthKey),
      });

      const result = await service.createAuthKey({ description: 'instance-123' });

      expect(mockFetch).toHaveBeenCalledWith(
        `https://api.tailscale.com/api/v2/tailnet/${TEST_TAILNET}/keys`,
        expect.objectContaining({
          method: 'POST',
        })
      );
      expect(result).toEqual(mockAuthKey);
    });

    it('sends correct body structure with default options', async () => {
      const mockAuthKey = {
        id: 'key-1',
        key: 'tskey-auth-abc',
        description: 'test-key',
        created: '2024-01-01T00:00:00Z',
        expires: '2024-01-02T00:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAuthKey),
      });

      await service.createAuthKey({ description: 'test-key' });

      const callArgs = mockFetch.mock.calls[0];
      const body = JSON.parse(callArgs[1].body);

      expect(body).toEqual({
        capabilities: {
          devices: {
            create: {
              reusable: false,
              ephemeral: true,
              preauthorized: true,
              tags: ['tag:clawdbot-instance'],
            },
          },
        },
        expirySeconds: 86400,
        description: 'test-key',
      });
    });

    it('applies custom options when provided', async () => {
      const mockAuthKey = {
        id: 'key-2',
        key: 'tskey-auth-def',
        description: 'custom-key',
        created: '2024-01-01T00:00:00Z',
        expires: '2024-01-03T00:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAuthKey),
      });

      await service.createAuthKey({
        description: 'custom-key',
        expirySeconds: 3600,
        ephemeral: false,
        preauthorized: false,
        tags: ['tag:custom'],
      });

      const callArgs = mockFetch.mock.calls[0];
      const body = JSON.parse(callArgs[1].body);

      expect(body).toEqual({
        capabilities: {
          devices: {
            create: {
              reusable: false,
              ephemeral: false,
              preauthorized: false,
              tags: ['tag:custom'],
            },
          },
        },
        expirySeconds: 3600,
        description: 'custom-key',
      });
    });
  });

  describe('getDevice', () => {
    it('returns device when found', async () => {
      const mockDevice = {
        id: 'device-1',
        name: 'clawdbot-vm1',
        hostname: 'clawdbot-vm1',
        addresses: ['100.64.0.1'],
        online: true,
        lastSeen: '2024-01-01T12:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDevice),
      });

      const result = await service.getDevice('device-1');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.tailscale.com/api/v2/device/device-1',
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(mockDevice);
    });

    it('returns null on error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Not Found',
        json: () => Promise.resolve({ message: 'Not found' }),
      });

      const result = await service.getDevice('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getDeviceByHostname', () => {
    const mockDevices = [
      {
        id: 'device-1',
        name: 'clawdbot-vm1',
        hostname: 'clawdbot-vm1',
        addresses: ['100.64.0.1'],
        online: true,
        lastSeen: '2024-01-01T12:00:00Z',
      },
      {
        id: 'device-2',
        name: 'clawdbot-vm2',
        hostname: 'clawdbot-vm2',
        addresses: ['100.64.0.2'],
        online: false,
        lastSeen: '2024-01-01T11:00:00Z',
      },
    ];

    it('returns device when hostname matches', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ devices: mockDevices }),
      });

      const result = await service.getDeviceByHostname('clawdbot-vm2');

      expect(result).toEqual(mockDevices[1]);
    });

    it('returns null when hostname not found', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ devices: mockDevices }),
      });

      const result = await service.getDeviceByHostname('nonexistent-host');

      expect(result).toBeNull();
    });
  });

  describe('listDevices', () => {
    it('returns devices array', async () => {
      const mockDevices = [
        {
          id: 'device-1',
          name: 'clawdbot-vm1',
          hostname: 'clawdbot-vm1',
          addresses: ['100.64.0.1'],
          online: true,
          lastSeen: '2024-01-01T12:00:00Z',
        },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ devices: mockDevices }),
      });

      const result = await service.listDevices();

      expect(mockFetch).toHaveBeenCalledWith(
        `https://api.tailscale.com/api/v2/tailnet/${TEST_TAILNET}/devices`,
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(mockDevices);
    });
  });

  describe('deleteDevice', () => {
    it('sends DELETE to correct URL', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      await expect(service.deleteDevice('device-1')).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.tailscale.com/api/v2/device/device-1',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  describe('isDeviceOnline', () => {
    it('returns true when device is online', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            devices: [
              {
                id: 'device-1',
                name: 'clawdbot-vm1',
                hostname: 'clawdbot-vm1',
                addresses: ['100.64.0.1'],
                online: true,
                lastSeen: '2024-01-01T12:00:00Z',
              },
            ],
          }),
      });

      const result = await service.isDeviceOnline('clawdbot-vm1');

      expect(result).toBe(true);
    });

    it('returns false when device is not found', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ devices: [] }),
      });

      const result = await service.isDeviceOnline('nonexistent');

      expect(result).toBe(false);
    });

    it('returns false when device is offline', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            devices: [
              {
                id: 'device-1',
                name: 'clawdbot-vm1',
                hostname: 'clawdbot-vm1',
                addresses: ['100.64.0.1'],
                online: false,
                lastSeen: '2024-01-01T10:00:00Z',
              },
            ],
          }),
      });

      const result = await service.isDeviceOnline('clawdbot-vm1');

      expect(result).toBe(false);
    });
  });

  describe('getDeviceIp', () => {
    it('returns 100.x address when available', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            devices: [
              {
                id: 'device-1',
                name: 'clawdbot-vm1',
                hostname: 'clawdbot-vm1',
                addresses: ['fd7a:115c:a1e0::1', '100.64.0.1'],
                online: true,
                lastSeen: '2024-01-01T12:00:00Z',
              },
            ],
          }),
      });

      const result = await service.getDeviceIp('clawdbot-vm1');

      expect(result).toBe('100.64.0.1');
    });

    it('returns first address if no 100.x address exists', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            devices: [
              {
                id: 'device-1',
                name: 'clawdbot-vm1',
                hostname: 'clawdbot-vm1',
                addresses: ['fd7a:115c:a1e0::1', '192.168.1.10'],
                online: true,
                lastSeen: '2024-01-01T12:00:00Z',
              },
            ],
          }),
      });

      const result = await service.getDeviceIp('clawdbot-vm1');

      expect(result).toBe('fd7a:115c:a1e0::1');
    });

    it('returns null when device not found', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ devices: [] }),
      });

      const result = await service.getDeviceIp('nonexistent');

      expect(result).toBeNull();
    });

    it('returns null when device has empty addresses', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            devices: [
              {
                id: 'device-1',
                name: 'clawdbot-vm1',
                hostname: 'clawdbot-vm1',
                addresses: [],
                online: true,
                lastSeen: '2024-01-01T12:00:00Z',
              },
            ],
          }),
      });

      const result = await service.getDeviceIp('clawdbot-vm1');

      expect(result).toBeNull();
    });
  });
});
