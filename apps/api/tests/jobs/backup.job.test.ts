import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

import { backupWorker, type BackupJobData } from '../../src/jobs/backup.job.js';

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
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([]),
    },
  } as any;
}

describe('backupWorker', () => {
  let mockApp: ReturnType<typeof createMockApp>;

  const jobData: BackupJobData = {
    instanceId: 'inst_test',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    mockApp = createMockApp();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('skips when instance not found', async () => {
    mockApp.db.limit.mockResolvedValueOnce([]);

    await backupWorker(jobData, mockApp);

    expect(mockApp.log.warn).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst_test' }),
      'Instance not found for backup'
    );
  });

  it('skips when instance is not running', async () => {
    mockApp.db.limit.mockResolvedValueOnce([
      { id: 'inst_test', status: 'stopped', tailscaleIp: '100.64.0.1', userId: 'user_1' },
    ]);

    await backupWorker(jobData, mockApp);

    expect(mockApp.log.info).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst_test' }),
      'Instance not running, skipping backup'
    );
  });

  it('skips when no tailscaleIp', async () => {
    mockApp.db.limit.mockResolvedValueOnce([
      { id: 'inst_test', status: 'running', tailscaleIp: null, userId: 'user_1' },
    ]);

    await backupWorker(jobData, mockApp);

    expect(mockApp.log.info).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst_test' }),
      'Instance not running, skipping backup'
    );
  });

  it('logs backup.started activity', async () => {
    mockApp.db.limit.mockResolvedValueOnce([
      { id: 'inst_test', status: 'running', tailscaleIp: '100.64.0.1', userId: 'user_1' },
    ]);

    const promise = backupWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(6000);
    await promise;

    expect(mockApp.db.insert).toHaveBeenCalled();
    expect(mockApp.db.values).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'backup.started',
        instanceId: 'inst_test',
      })
    );
  });

  it('logs backup.completed activity on success', async () => {
    mockApp.db.limit.mockResolvedValueOnce([
      { id: 'inst_test', status: 'running', tailscaleIp: '100.64.0.1', userId: 'user_1' },
    ]);

    const promise = backupWorker(jobData, mockApp);
    await vi.advanceTimersByTimeAsync(6000);
    await promise;

    expect(mockApp.db.values).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'backup.completed',
      })
    );
  });

  it('logs backup.failed on error', async () => {
    // First limit call: initial instance lookup (running)
    mockApp.db.limit.mockResolvedValueOnce([
      { id: 'inst_test', status: 'running', tailscaleIp: '100.64.0.1', userId: 'user_1' },
    ]);
    // Make the insert().values() throw to trigger error path
    mockApp.db.values
      .mockImplementationOnce(() => {
        throw new Error('DB insert failed');
      });
    // Second limit call: instance lookup in catch block
    mockApp.db.limit.mockResolvedValueOnce([
      { id: 'inst_test', status: 'running', tailscaleIp: '100.64.0.1', userId: 'user_1' },
    ]);

    await expect(backupWorker(jobData, mockApp)).rejects.toThrow('DB insert failed');

    expect(mockApp.db.values).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'backup.failed',
      })
    );
  });
});
