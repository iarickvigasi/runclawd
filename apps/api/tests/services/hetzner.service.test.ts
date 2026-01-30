import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { HetznerService } from '../../src/services/hetzner.service.js';
import { ServiceUnavailableError } from '../../src/lib/errors.js';

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('HetznerService', () => {
  let service: HetznerService;

  beforeEach(() => {
    service = new HetznerService({
      apiToken: 'test_token',
      imageId: 'ubuntu-24.04',
    });
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createServer', () => {
    it('creates a server with correct parameters', async () => {
      const mockServer = {
        id: 123,
        name: 'test-server',
        status: 'running',
        public_net: {
          ipv4: { ip: '1.2.3.4' },
          ipv6: { ip: '2001:db8::1' },
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ server: mockServer }),
      });

      const result = await service.createServer({
        name: 'test-server',
        plan: {
          id: 'starter',
          name: 'Starter',
          hetzner: { serverType: 'cx22' },
          price: 29,
          features: [],
        },
        userData: 'cloud-init-data',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/servers',
        expect.objectContaining({
          method: 'POST',
          headers: {
            Authorization: 'Bearer test_token',
            'Content-Type': 'application/json',
          },
        })
      );

      expect(result).toEqual(mockServer);
    });

    it('throws ServiceUnavailableError on API error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: () =>
          Promise.resolve({
            error: { message: 'Invalid server type' },
          }),
      });

      await expect(
        service.createServer({
          name: 'test-server',
          plan: {
            id: 'starter',
            name: 'Starter',
            hetzner: { serverType: 'invalid' },
            price: 29,
            features: [],
          },
          userData: 'cloud-init-data',
        })
      ).rejects.toThrow('Hetzner API error: Invalid server type');
    });
  });

  describe('getServer', () => {
    it('returns server when found', async () => {
      const mockServer = {
        id: 123,
        name: 'test-server',
        status: 'running',
        public_net: {
          ipv4: { ip: '1.2.3.4' },
          ipv6: { ip: '2001:db8::1' },
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ server: mockServer }),
      });

      const result = await service.getServer(123);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/servers/123',
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(mockServer);
    });

    it('returns null when server not found (404)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: () => Promise.resolve({ error: { message: 'Not found' } }),
      });

      const result = await service.getServer(999);

      expect(result).toBeNull();
    });

    it('throws on 500 error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: () => Promise.resolve({ error: { message: 'Internal error' } }),
      });

      await expect(service.getServer(123)).rejects.toThrow('Hetzner API error: Internal error');
    });

    it('throws on 429 rate limit', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        json: () => Promise.resolve({ error: { message: 'Rate limit exceeded' } }),
      });

      await expect(service.getServer(123)).rejects.toThrow(
        'Hetzner API error: Rate limit exceeded'
      );
    });
  });

  describe('deleteServer', () => {
    it('deletes server successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      await expect(service.deleteServer(123)).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/servers/123',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  describe('powerOnServer', () => {
    it('powers on server successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ action: { status: 'running' } }),
      });

      await expect(service.powerOnServer(123)).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/servers/123/actions/poweron',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('powerOffServer', () => {
    it('powers off server successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ action: { status: 'running' } }),
      });

      await expect(service.powerOffServer(123)).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/servers/123/actions/poweroff',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('rebootServer', () => {
    it('reboots server successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ action: { status: 'running' } }),
      });

      await expect(service.rebootServer(123)).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/servers/123/actions/reboot',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('createVolume', () => {
    it('creates volume with correct parameters', async () => {
      const mockVolume = {
        id: 456,
        name: 'test-volume',
        size: 50,
        status: 'available',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ volume: mockVolume }),
      });

      const result = await service.createVolume({
        name: 'test-volume',
        size: 50,
        serverId: 123,
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/volumes',
        expect.objectContaining({ method: 'POST' })
      );
      expect(result).toEqual(mockVolume);
    });
  });

  describe('getVolume', () => {
    it('returns volume when found', async () => {
      const mockVolume = {
        id: 456,
        name: 'test-volume',
        size: 50,
        status: 'available',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ volume: mockVolume }),
      });

      const result = await service.getVolume(456);

      expect(result).toEqual(mockVolume);
    });

    it('returns null when volume not found (404)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: () => Promise.resolve({ error: { message: 'Not found' } }),
      });

      const result = await service.getVolume(999);

      expect(result).toBeNull();
    });

    it('throws on 500 error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: () => Promise.resolve({ error: { message: 'Internal error' } }),
      });

      await expect(service.getVolume(456)).rejects.toThrow('Hetzner API error: Internal error');
    });
  });

  describe('deleteVolume', () => {
    it('deletes volume successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      await expect(service.deleteVolume(456)).resolves.toBeUndefined();
    });
  });

  describe('detachVolume', () => {
    it('detaches volume successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ action: { status: 'running' } }),
      });

      await expect(service.detachVolume(456)).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hetzner.cloud/v1/volumes/456/actions/detach',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('getServerMetrics', () => {
    it('retrieves server metrics', async () => {
      const mockMetrics = {
        time_series: {
          cpu: { values: [[1234567890, 45.2]] },
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ metrics: mockMetrics }),
      });

      const result = await service.getServerMetrics(123, 'cpu');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringMatching(/\/servers\/123\/metrics\?type=cpu&start=.*&end=.*/),
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(mockMetrics);
    });
  });

  describe('error handling', () => {
    it('falls back to statusText when JSON parse fails in error response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: () => Promise.reject(new Error('JSON parse error')),
      });

      await expect(service.deleteServer(123)).rejects.toThrow(
        'Hetzner API error: Internal Server Error'
      );
    });

    it('network error in getServer throws', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(service.getServer(999)).rejects.toThrow('Network error');
    });

    it('network error in getVolume throws', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(service.getVolume(999)).rejects.toThrow('Network error');
    });

    it('throws ServiceUnavailableError on API error with message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: () => Promise.resolve({ error: { message: 'Insufficient permissions' } }),
      });

      await expect(service.createVolume({ name: 'vol', size: 50, serverId: 1 })).rejects.toThrow(
        'Hetzner API error: Insufficient permissions'
      );
    });

    it('throws ServiceUnavailableError with statusText when no error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: () => Promise.resolve({}),
      });

      await expect(service.detachVolume(456)).rejects.toThrow(
        'Hetzner API error: Service Unavailable'
      );
    });

    it('ServiceUnavailableError carries httpStatus from response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        json: () => Promise.resolve({ error: { message: 'Rate limited' } }),
      });

      try {
        await service.deleteServer(123);
        expect.unreachable('should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ServiceUnavailableError);
        expect((error as ServiceUnavailableError).httpStatus).toBe(429);
      }
    });
  });
});
