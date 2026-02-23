import pino from 'pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PoolManager, type PoolConfig } from '../pool/manager.js';
import { ProvisionerClient } from '../pool/provisioner-client.js';

// Silence logs during tests
const logger = pino({ level: 'silent' });

/**
 * Create a mock ProvisionerClient with configurable return values.
 */
function createMockProvisionerClient(overrides?: {
  createServer?: ReturnType<typeof vi.fn>;
  deleteServer?: ReturnType<typeof vi.fn>;
  getJobStatus?: ReturnType<typeof vi.fn>;
  getServer?: ReturnType<typeof vi.fn>;
}) {
  return {
    createServer: overrides?.createServer ??
      vi.fn().mockResolvedValue({
        ok: true,
        data: { jobId: 'job-1', serverId: 'srv-new' },
      }),
    deleteServer: overrides?.deleteServer ??
      vi.fn().mockResolvedValue({
        ok: true,
        data: { jobId: 'job-del', serverId: 'srv-del' },
      }),
    getJobStatus: overrides?.getJobStatus ??
      vi.fn().mockResolvedValue({
        ok: true,
        data: { jobId: 'job-1', serverId: 'srv-new', status: 'success' },
      }),
    getServer: overrides?.getServer ??
      vi.fn().mockResolvedValue({
        ok: true,
        data: { id: 'srv-1', ipv4: '1.2.3.4', status: 'running' },
      }),
  } as unknown as ProvisionerClient;
}

const defaultConfig: PoolConfig = {
  targetSize: 3,
  snapshotId: 'snap-golden',
  region: 'hel1',
  sshKeyIds: ['key-1'],
};

/**
 * Create a mock DB with in-memory vps_pool rows.
 */
function createMockDb(initialRows: Array<Record<string, unknown>> = []) {
  const rows = [...initialRows];
  let insertCallCount = 0;

  const mockDb = {
    select: vi.fn().mockImplementation(() => ({
      from: vi.fn().mockImplementation(() => ({
        where: vi.fn().mockImplementation((condition?: unknown) => {
          // Return matching rows or filtered set
          return Object.assign(Promise.resolve([...rows]), {
            orderBy: vi.fn().mockImplementation(() => ({
              limit: vi.fn().mockImplementation((n: number) => {
                // Filter available for claim
                const available = rows.filter(
                  (r) => r.status === 'available',
                );
                // Sort by createdAt ascending
                available.sort(
                  (a, b) =>
                    new Date(a.createdAt as string).getTime() -
                    new Date(b.createdAt as string).getTime(),
                );
                return Promise.resolve(available.slice(0, n));
              }),
            })),
          });
        }),
        groupBy: vi.fn().mockImplementation(() => {
          // Group by status
          const groups = new Map<string, number>();
          for (const row of rows) {
            const status = row.status as string;
            groups.set(status, (groups.get(status) ?? 0) + 1);
          }
          return Promise.resolve(
            Array.from(groups.entries()).map(([status, count]) => ({
              status,
              count,
            })),
          );
        }),
      })),
    })),

    insert: vi.fn().mockImplementation(() => ({
      values: vi.fn().mockImplementation((val: Record<string, unknown>) => {
        insertCallCount++;
        rows.push({
          id: crypto.randomUUID(),
          ...val,
          createdAt: new Date().toISOString(),
        });
        return Promise.resolve();
      }),
    })),

    update: vi.fn().mockImplementation(() => ({
      set: vi.fn().mockImplementation((updates: Record<string, unknown>) => ({
        where: vi.fn().mockImplementation(() => {
          // Apply updates to matching rows (simplified)
          for (const row of rows) {
            Object.assign(row, updates);
          }
          return Promise.resolve();
        }),
      })),
    })),

    delete: vi.fn().mockImplementation(() => ({
      where: vi.fn().mockImplementation(() => {
        // Remove last row (simplified)
        rows.pop();
        return Promise.resolve();
      }),
    })),

    getRows: () => rows,
    getInsertCallCount: () => insertCallCount,
  };

  return mockDb;
}

describe('PoolManager', () => {
  describe('checkAndReplenish', () => {
    it('does not create servers when pool is at target size', async () => {
      // Pool has 3 active VPSes
      const mockDb = createMockDb([
        {
          id: '1',
          serverId: 'srv-1',
          status: 'available',
          createdAt: '2026-01-01',
        },
        {
          id: '2',
          serverId: 'srv-2',
          status: 'available',
          createdAt: '2026-01-01',
        },
        {
          id: '3',
          serverId: 'srv-3',
          status: 'warming',
          createdAt: '2026-01-01',
        },
      ]);

      // Override select to return count of 3
      mockDb.select.mockImplementation(() => ({
        from: vi.fn().mockImplementation(() => ({
          where: vi.fn().mockResolvedValue([{ count: 3 }]),
        })),
      }));

      const mockClient = createMockProvisionerClient();
      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      await manager.checkAndReplenish();

      expect(mockClient.createServer).not.toHaveBeenCalled();
    });

    it('creates servers when pool is below target size', async () => {
      const mockDb = createMockDb([
        {
          id: '1',
          serverId: 'srv-1',
          status: 'available',
          createdAt: '2026-01-01',
        },
      ]);

      // Override select to return count of 1
      mockDb.select.mockImplementation(() => ({
        from: vi.fn().mockImplementation(() => ({
          where: vi.fn().mockResolvedValue([{ count: 1 }]),
        })),
      }));

      const mockClient = createMockProvisionerClient();
      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      await manager.checkAndReplenish();

      // Should create 2 servers (target 3, current 1)
      expect(mockClient.createServer).toHaveBeenCalledTimes(2);
      expect(mockDb.getInsertCallCount()).toBe(2);
    });

    it('continues creating servers when one provisioner call fails', async () => {
      const mockDb = createMockDb();

      // Override select to return count of 0
      mockDb.select.mockImplementation(() => ({
        from: vi.fn().mockImplementation(() => ({
          where: vi.fn().mockResolvedValue([{ count: 0 }]),
        })),
      }));

      const createServerMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          data: { jobId: 'job-1', serverId: 'srv-1' },
        })
        .mockResolvedValueOnce({
          ok: false,
          error: { code: 'PROVISIONER_ERROR', message: 'Rate limited' },
        })
        .mockResolvedValueOnce({
          ok: true,
          data: { jobId: 'job-3', serverId: 'srv-3' },
        });

      const mockClient = createMockProvisionerClient({
        createServer: createServerMock,
      });

      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      await manager.checkAndReplenish();

      // All 3 calls were attempted
      expect(createServerMock).toHaveBeenCalledTimes(3);
      // Only 2 succeeded and got inserted
      expect(mockDb.getInsertCallCount()).toBe(2);
    });
  });

  describe('claimVps', () => {
    it('claims the oldest available VPS and marks as assigned', async () => {
      const mockDb = createMockDb([
        {
          id: 'uuid-1',
          serverId: 'srv-old',
          status: 'available',
          ipv4: '1.2.3.4',
          daemonToken: 'tok-old',
          createdAt: '2026-01-01',
        },
        {
          id: 'uuid-2',
          serverId: 'srv-new',
          status: 'available',
          ipv4: '5.6.7.8',
          daemonToken: 'tok-new',
          createdAt: '2026-01-02',
        },
      ]);

      const mockClient = createMockProvisionerClient();
      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      const result = await manager.claimVps('user-123');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.serverId).toBe('srv-old');
        expect(result.data.ipv4).toBe('1.2.3.4');
        expect(result.data.daemonToken).toBe('tok-old');
      }
    });

    it('returns err when no VPSes available and fallback fails', async () => {
      const mockDb = createMockDb([]); // No VPSes

      // Override select to return empty for availability check
      mockDb.select.mockImplementation(() => ({
        from: vi.fn().mockImplementation(() => ({
          where: vi.fn().mockImplementation(() =>
            Object.assign(Promise.resolve([]), {
              orderBy: vi.fn().mockImplementation(() => ({
                limit: vi.fn().mockResolvedValue([]),
              })),
            }),
          ),
        })),
      }));

      const mockClient = createMockProvisionerClient({
        createServer: vi.fn().mockResolvedValue({
          ok: false,
          error: { code: 'FALLBACK_FAILED', message: 'No fallback available' },
        }),
      });

      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      const result = await manager.claimVps('user-123');

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NO_VPS_AVAILABLE');
      }
    });

    it('triggers replenishment after successful claim', async () => {
      const mockDb = createMockDb([
        {
          id: 'uuid-1',
          serverId: 'srv-1',
          status: 'available',
          ipv4: '1.2.3.4',
          daemonToken: 'tok-1',
          createdAt: '2026-01-01',
        },
      ]);

      // After claim, select for replenishment returns 0
      let selectCallCount = 0;
      mockDb.select.mockImplementation(() => ({
        from: vi.fn().mockImplementation(() => ({
          where: vi.fn().mockImplementation(() => {
            selectCallCount++;
            if (selectCallCount === 1) {
              // First call: claimVps looking for available
              return Object.assign(Promise.resolve([]), {
                orderBy: vi.fn().mockImplementation(() => ({
                  limit: vi.fn().mockResolvedValue([
                    {
                      id: 'uuid-1',
                      serverId: 'srv-1',
                      status: 'available',
                      ipv4: '1.2.3.4',
                      daemonToken: 'tok-1',
                      createdAt: '2026-01-01',
                    },
                  ]),
                })),
              });
            }
            // Subsequent calls: replenishment count check
            return Promise.resolve([{ count: 0 }]);
          }),
        })),
      }));

      const mockClient = createMockProvisionerClient();
      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      const result = await manager.claimVps('user-123');
      expect(result.ok).toBe(true);

      // Wait for fire-and-forget replenishment
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Replenishment should have been called (creating servers)
      expect(mockClient.createServer).toHaveBeenCalled();
    });
  });

  describe('getPoolStatus', () => {
    it('returns correct counts by status', async () => {
      const mockDb = createMockDb([
        { status: 'available' },
        { status: 'available' },
        { status: 'provisioning' },
        { status: 'assigned' },
        { status: 'unhealthy' },
      ]);

      const mockClient = createMockProvisionerClient();
      const manager = new PoolManager(
        mockDb as never,
        mockClient,
        defaultConfig,
        logger,
      );

      const status = await manager.getPoolStatus();

      expect(status.total).toBe(5);
      expect(status.available).toBe(2);
      expect(status.provisioning).toBe(1);
      expect(status.assigned).toBe(1);
      expect(status.unhealthy).toBe(1);
      expect(status.warming).toBe(0);
    });
  });
});
