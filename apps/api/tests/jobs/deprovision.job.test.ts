import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

import { deprovisionWorker, type DeprovisionJobData } from '../../src/jobs/deprovision.job.js';

function createMockApp() {
  return {
    log: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
    },
    db: {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn(),
      delete: vi.fn().mockReturnThis(),
    },
    services: {
      terminal: {
        closeAllConnectionsForInstance: vi.fn(),
      },
      tailscale: {
        getDeviceByHostname: vi.fn().mockResolvedValue(null),
        deleteDevice: vi.fn().mockResolvedValue(undefined),
      },
      hetzner: {
        detachVolume: vi.fn().mockResolvedValue(undefined),
        deleteVolume: vi.fn().mockResolvedValue(undefined),
        deleteServer: vi.fn().mockResolvedValue(undefined),
      },
    },
  } as any;
}

describe('deprovisionWorker', () => {
  let mockApp: ReturnType<typeof createMockApp>;

  const jobData: DeprovisionJobData = {
    instanceId: 'inst_test',
    serverId: '123',
    volumeId: '456',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    mockApp = createMockApp();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns early when instance not found', async () => {
    mockApp.db.limit.mockResolvedValueOnce([]);

    await deprovisionWorker(jobData, mockApp);

    expect(mockApp.log.warn).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst_test' }),
      'Instance not found for deprovisioning'
    );
    expect(mockApp.services.hetzner.deleteServer).not.toHaveBeenCalled();
  });

  it('closes terminal connections', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.terminal.closeAllConnectionsForInstance).toHaveBeenCalledWith('inst_test');
  });

  it('deletes Tailscale device when found', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);
    mockApp.services.tailscale.getDeviceByHostname.mockResolvedValueOnce({ id: 'ts_device_1' });

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.tailscale.deleteDevice).toHaveBeenCalledWith('ts_device_1');
  });

  it('skips Tailscale deletion when no customerId', async () => {
    const instance = { id: 'inst_test', customerId: '' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.tailscale.getDeviceByHostname).not.toHaveBeenCalled();
  });

  it('detaches and deletes volume', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.hetzner.detachVolume).toHaveBeenCalledWith(456);
    expect(mockApp.services.hetzner.deleteVolume).toHaveBeenCalledWith(456);
  });

  it('skips volume deletion when no volumeId', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    await deprovisionWorker({ ...jobData, volumeId: null }, mockApp);

    expect(mockApp.services.hetzner.detachVolume).not.toHaveBeenCalled();
  });

  it('deletes server', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.hetzner.deleteServer).toHaveBeenCalledWith(123);
  });

  it('skips server deletion when no serverId', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    const promise = deprovisionWorker({ ...jobData, serverId: null }, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.hetzner.deleteServer).not.toHaveBeenCalled();
  });

  it('deletes instance record', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.delete).toHaveBeenCalled();
  });

  it('catches volume deletion errors as warnings', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);
    mockApp.services.hetzner.detachVolume.mockRejectedValueOnce(new Error('detach failed'));

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.log.warn).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst_test' }),
      expect.stringContaining('Failed to delete volume')
    );
    // Should still continue to delete server
    expect(mockApp.services.hetzner.deleteServer).toHaveBeenCalled();
  });
});
