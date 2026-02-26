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
      provisioner: {
        deprovision: vi
          .fn()
          .mockResolvedValue({ instance_id: 'inst_test', status: 'deprovisioning' }),
      },
      terminal: {
        closeAllConnectionsForInstance: vi.fn(),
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
    expect(mockApp.services.provisioner.deprovision).not.toHaveBeenCalled();
  });

  it('closes terminal connections', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    await deprovisionWorker(jobData, mockApp);

    expect(mockApp.services.terminal.closeAllConnectionsForInstance).toHaveBeenCalledWith(
      'inst_test'
    );
  });

  it('calls Go provisioner deprovision', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    await deprovisionWorker(jobData, mockApp);

    expect(mockApp.services.provisioner.deprovision).toHaveBeenCalledWith('inst_test');
  });

  it('falls back to HetznerService when Go returns 404', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);
    mockApp.services.provisioner.deprovision.mockRejectedValueOnce(
      new Error('Provisioner API error: not found (404)')
    );

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000); // wait for detach delay
    await promise;

    expect(mockApp.services.hetzner.deleteServer).toHaveBeenCalledWith(123);
    expect(mockApp.services.hetzner.detachVolume).toHaveBeenCalledWith(456);
    expect(mockApp.services.hetzner.deleteVolume).toHaveBeenCalledWith(456);
  });

  it('falls back to HetznerService on unexpected Go errors', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);
    mockApp.services.provisioner.deprovision.mockRejectedValueOnce(new Error('Connection refused'));

    const promise = deprovisionWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.hetzner.deleteServer).toHaveBeenCalledWith(123);
  });

  it('deletes instance record from DB', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);

    await deprovisionWorker(jobData, mockApp);

    expect(mockApp.db.delete).toHaveBeenCalled();
  });

  it('skips HetznerService fallback for null serverId/volumeId', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);
    mockApp.services.provisioner.deprovision.mockRejectedValueOnce(new Error('404'));

    await deprovisionWorker({ ...jobData, serverId: null, volumeId: null }, mockApp);

    expect(mockApp.services.hetzner.deleteServer).not.toHaveBeenCalled();
    expect(mockApp.services.hetzner.detachVolume).not.toHaveBeenCalled();
  });

  it('handles volume deletion errors during fallback as warnings', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test' };
    mockApp.db.limit.mockResolvedValueOnce([instance]);
    mockApp.services.provisioner.deprovision.mockRejectedValueOnce(new Error('not found'));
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
