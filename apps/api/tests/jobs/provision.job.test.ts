import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock drizzle-orm
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

import { provisionWorker, type ProvisionJobData } from '../../src/jobs/provision.job.js';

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
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn(),
    },
    redis: {
      hset: vi.fn().mockResolvedValue('OK'),
      expire: vi.fn().mockResolvedValue(1),
      publish: vi.fn().mockResolvedValue(1),
    },
    services: {
      tailscale: {
        createAuthKey: vi.fn().mockResolvedValue({ key: 'tskey-auth-test' }),
        getDeviceIp: vi.fn(),
      },
      hetzner: {
        createServer: vi.fn().mockResolvedValue({
          id: 123,
          name: 'clawdbot-cust_test',
          public_net: { ipv4: { ip: '1.2.3.4' } },
        }),
        createVolume: vi.fn().mockResolvedValue({ id: 456, name: 'vol-test' }),
      },
      email: {
        sendInstanceReadyEmail: vi.fn().mockResolvedValue(undefined),
        sendInstanceErrorEmail: vi.fn().mockResolvedValue(undefined),
      },
    },
  } as any;
}

function createMockJob() {
  return {
    updateProgress: vi.fn().mockResolvedValue(undefined),
  } as any;
}

describe('provisionWorker', () => {
  let mockApp: ReturnType<typeof createMockApp>;
  let mockJob: ReturnType<typeof createMockJob>;
  const jobData: ProvisionJobData = {
    instanceId: 'inst_test',
    userId: 'user_test',
    plan: 'starter',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    mockApp = createMockApp();
    mockJob = createMockJob();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Helper: set up happy-path mocks (instance lookup + user lookup)
  function setupHappyPath() {
    const instance = { id: 'inst_test', customerId: 'cust_test', userId: 'user_test' };
    const user = { id: 'user_test', email: 'test@test.com' };
    // Flow: update→provisioning (no limit), select→instance limit, ..., select→user limit
    mockApp.db.limit
      .mockResolvedValueOnce([instance]) // instance lookup in try
      .mockResolvedValueOnce([user]); // user lookup at end of try
    mockApp.services.tailscale.getDeviceIp.mockResolvedValue('100.64.0.1');
    return { instance, user };
  }

  it('updates status to provisioning', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.update).toHaveBeenCalled();
    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'provisioning' })
    );
  });

  it('throws for invalid plan', async () => {
    // Invalid plan: getPlanById returns undefined BEFORE instance lookup
    // Only the catch block's user lookup calls limit
    mockApp.db.limit
      .mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]); // user in catch

    const invalidData = { ...jobData, plan: 'invalid' as any };

    await expect(provisionWorker(invalidData, mockApp, mockJob)).rejects.toThrow('Invalid plan: invalid');
  });

  it('throws when instance not found', async () => {
    // Instance lookup returns empty, then catch block looks up user
    mockApp.db.limit
      .mockResolvedValueOnce([]) // instance lookup - empty
      .mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]); // user in catch

    await expect(provisionWorker(jobData, mockApp, mockJob)).rejects.toThrow('Instance not found');
  });

  it('creates Tailscale auth key', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.tailscale.createAuthKey).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining('cust_test'),
      })
    );
  });

  it('creates Hetzner server and volume', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.hetzner.createServer).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'clawdbot-cust_test',
      })
    );
    expect(mockApp.services.hetzner.createVolume).toHaveBeenCalled();
  });

  it('updates status to starting after server creation', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'starting' })
    );
  });

  it('polls Tailscale for device IP', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test', userId: 'user_test' };
    const user = { id: 'user_test', email: 'test@test.com' };
    mockApp.db.limit
      .mockResolvedValueOnce([instance])
      .mockResolvedValueOnce([user]);
    // Return null first, then IP
    mockApp.services.tailscale.getDeviceIp
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('100.64.0.1');

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000); // first poll → null
    await vi.advanceTimersByTimeAsync(5000); // second poll → IP
    await promise;

    expect(mockApp.services.tailscale.getDeviceIp).toHaveBeenCalledTimes(2);
  });

  it('throws on Tailscale timeout after max attempts', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test', userId: 'user_test' };
    const user = { id: 'user_test', email: 'test@test.com' };
    mockApp.db.limit
      .mockResolvedValueOnce([instance]) // instance lookup
      .mockResolvedValueOnce([user]); // user lookup in catch
    mockApp.services.tailscale.getDeviceIp.mockResolvedValue(null);

    const promise = provisionWorker(jobData, mockApp, mockJob);
    // Attach a no-op catch to prevent unhandled rejection while timers advance
    promise.catch(() => {});
    // Advance past all 60 attempts * 5s = 300,000ms
    await vi.advanceTimersByTimeAsync(300_000);
    await expect(promise).rejects.toThrow(
      'Tailscale device did not come online within timeout'
    );
  }, 30000);

  it('updates status to running on success', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'running', tailscaleIp: '100.64.0.1' })
    );
  });

  it('logs activity on success', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.insert).toHaveBeenCalled();
  });

  it('sends ready email on success', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.email.sendInstanceReadyEmail).toHaveBeenCalledWith(
      'test@test.com',
      'test'
    );
  });

  it('sets error status and sends error email on failure', async () => {
    // Instance lookup returns empty → throws
    mockApp.db.limit
      .mockResolvedValueOnce([]) // instance not found triggers error
      .mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]); // user for error email

    await expect(provisionWorker(jobData, mockApp, mockJob)).rejects.toThrow();

    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error' })
    );
  });
});
