import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
    and: vi.fn((...conditions) => ({ conditions, type: 'and' })),
    ne: vi.fn((col, val) => ({ col, val, type: 'ne' })),
    isNotNull: vi.fn((col) => ({ col, type: 'isNotNull' })),
  };
});

import { monitorWorker } from '../../src/jobs/monitor.job.js';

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
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([]),
    },
    services: {
      hetzner: {
        getServer: vi.fn().mockResolvedValue({ status: 'running' }),
      },
    },
  } as any;
}

describe('monitorWorker', () => {
  let mockApp: ReturnType<typeof createMockApp>;

  beforeEach(() => {
    mockApp = createMockApp();
    vi.clearAllMocks();
  });

  describe('running instances', () => {
    it('detects offline device and sets error status', async () => {
      // where() call order: 1) running select, 2) update.set.where, 3) transitioning select
      mockApp.db.where
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'running', customerId: 'cust_1', serverId: '123' },
        ])
        .mockReturnValueOnce(mockApp.db) // update().set().where() — return db for await
        .mockResolvedValueOnce([]); // transitioning instances query
      mockApp.services.hetzner.getServer.mockResolvedValueOnce(null);

      await monitorWorker({}, mockApp);

      expect(mockApp.db.set).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'error', errorMessage: 'Server not found' })
      );
    });

    it('detects server not found and sets error status', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'running', customerId: 'cust_1', serverId: '123' },
        ])
        .mockReturnValueOnce(mockApp.db)
        .mockResolvedValueOnce([]);
      mockApp.services.hetzner.getServer.mockResolvedValueOnce(null);

      await monitorWorker({}, mockApp);

      expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
    });

    it('detects server powered off and sets stopped status', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'running', customerId: 'cust_1', serverId: '123' },
        ])
        .mockReturnValueOnce(mockApp.db)
        .mockResolvedValueOnce([]);
      mockApp.services.hetzner.getServer.mockResolvedValueOnce({ status: 'off' });

      await monitorWorker({}, mockApp);

      expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'stopped' }));
    });

    it('does not update healthy running instance', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'running', customerId: 'cust_1', serverId: '123' },
        ])
        .mockResolvedValueOnce([]); // transitioning instances (empty)
      mockApp.services.hetzner.getServer.mockResolvedValueOnce({ status: 'running' });

      await monitorWorker({}, mockApp);

      expect(mockApp.db.update).not.toHaveBeenCalled();
    });
  });

  describe('transitioning instances', () => {
    it('transitions starting instance to running when server is running', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([]) // running instances (empty)
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'starting', customerId: 'cust_1', serverId: '123' },
        ]) // transitioning instances
        .mockReturnValueOnce(mockApp.db); // update().set().where()
      mockApp.services.hetzner.getServer.mockResolvedValueOnce({ status: 'running' });

      await monitorWorker({}, mockApp);

      expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'running' }));
    });

    it('transitions stopping instance to stopped when server off', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([]) // running instances
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'stopping', customerId: 'cust_1', serverId: '123' },
        ]) // transitioning
        .mockReturnValueOnce(mockApp.db); // update().set().where()
      mockApp.services.hetzner.getServer.mockResolvedValueOnce({ status: 'off' });

      await monitorWorker({}, mockApp);

      expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'stopped' }));
    });

    it('skips instance with no serverId', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([]) // running instances
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'starting', customerId: 'cust_1', serverId: null },
        ]); // transitioning

      await monitorWorker({}, mockApp);

      expect(mockApp.services.hetzner.getServer).not.toHaveBeenCalled();
    });
  });

  describe('error isolation', () => {
    it('isolates per-instance errors', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'running', customerId: 'cust_1', serverId: '123' },
          { id: 'inst_2', status: 'running', customerId: 'cust_2', serverId: '456' },
        ])
        .mockResolvedValueOnce([]); // transitioning instances
      // First instance check fails
      mockApp.services.hetzner.getServer.mockRejectedValueOnce(new Error('API error'));
      // Second instance check succeeds
      mockApp.services.hetzner.getServer.mockResolvedValueOnce({ status: 'running' });

      // Should not throw
      await monitorWorker({}, mockApp);

      expect(mockApp.log.warn).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst_1' }),
        expect.stringContaining('Transient error checking instance health')
      );
    });

    it('does not mark instance as error on transient API failure', async () => {
      mockApp.db.where
        .mockResolvedValueOnce([
          { id: 'inst_1', status: 'running', customerId: 'cust_1', serverId: '123' },
        ])
        .mockResolvedValueOnce([]); // transitioning instances
      // Simulate a transient 500 error (after getServer fix, this throws instead of returning null)
      mockApp.services.hetzner.getServer.mockRejectedValueOnce(
        new Error('Hetzner API error: Internal error')
      );

      await monitorWorker({}, mockApp);

      // Should NOT have called update (no status change to 'error')
      expect(mockApp.db.update).not.toHaveBeenCalled();
      expect(mockApp.log.warn).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst_1' }),
        expect.stringContaining('Transient error checking instance health')
      );
    });
  });
});
