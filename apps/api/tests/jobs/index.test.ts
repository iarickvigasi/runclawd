import { describe, it, expect, vi, beforeEach } from 'vitest';

import { startWorkers, getProvisionQueue, getBackupQueue, getMonitorQueue } from '../../src/jobs/index.js';

describe('Job Queue Index', () => {
  let mockApp: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockApp = {
      log: {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
      },
      addHook: vi.fn(),
    };
  });

  describe('startWorkers', () => {
    it('creates 3 queues', async () => {
      await startWorkers(mockApp);

      expect(getProvisionQueue()).toBeDefined();
      expect(getBackupQueue()).toBeDefined();
      expect(getMonitorQueue()).toBeDefined();
    });

    it('adds recurring monitor job', async () => {
      await startWorkers(mockApp);

      const monitorQueue = getMonitorQueue();
      expect(monitorQueue.add).toHaveBeenCalledWith(
        'health-check',
        {},
        expect.objectContaining({
          repeat: { every: 5 * 60 * 1000 },
        })
      );
    });

    it('registers onClose hook for graceful shutdown', async () => {
      await startWorkers(mockApp);

      expect(mockApp.addHook).toHaveBeenCalledWith('onClose', expect.any(Function));
    });

    it('logs that workers started', async () => {
      await startWorkers(mockApp);

      expect(mockApp.log.info).toHaveBeenCalledWith('Job workers started');
    });
  });

  describe('getProvisionQueue', () => {
    it('returns provision queue after init', async () => {
      await startWorkers(mockApp);
      expect(getProvisionQueue()).toBeDefined();
    });
  });

  describe('getBackupQueue', () => {
    it('returns backup queue after init', async () => {
      await startWorkers(mockApp);
      expect(getBackupQueue()).toBeDefined();
    });
  });

  describe('getMonitorQueue', () => {
    it('returns monitor queue after init', async () => {
      await startWorkers(mockApp);
      expect(getMonitorQueue()).toBeDefined();
    });
  });
});
