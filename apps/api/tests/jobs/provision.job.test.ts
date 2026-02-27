import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock drizzle-orm
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

// Mock ssh-keys module — only encryptPrivateKey is used now (generateSshKeyPair removed)
vi.mock('../../src/lib/ssh-keys.js', () => ({
  encryptPrivateKey: vi.fn().mockReturnValue('iv:authTag:encryptedData'),
}));

import { provisionWorker, type ProvisionJobData } from '../../src/jobs/provision.job.js';
import type { ProvisionerJob } from '../../src/services/provisioner.service.js';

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
      provisioner: {
        provision: vi.fn().mockResolvedValue({ instance_id: 'inst_test', status: 'pending' }),
        getStatus: vi.fn(),
        deprovision: vi
          .fn()
          .mockResolvedValue({ instance_id: 'inst_test', status: 'deprovisioning' }),
        health: vi.fn().mockResolvedValue({ status: 'ok', version: '0.1.0' }),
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

/**
 * Helper to set up sequential getStatus poll responses.
 */
function setupProvisionerPolling(mockApp: any, steps: Array<Partial<ProvisionerJob>>) {
  for (const step of steps) {
    mockApp.services.provisioner.getStatus.mockResolvedValueOnce({
      instance_id: 'inst_test',
      status: 'running',
      step: 'creating_ssh_key',
      percent: 10,
      message: 'Working...',
      updated_at: new Date().toISOString(),
      ...step,
    });
  }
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

  // Helper: set up happy-path mocks — single-poll completion
  function setupHappyPath() {
    const user = { id: 'user_test', email: 'test@test.com' };
    // User lookup at end (on completion)
    mockApp.db.limit.mockResolvedValueOnce([user]);
    // getStatus returns done on first poll
    setupProvisionerPolling(mockApp, [
      {
        status: 'done',
        step: 'complete',
        percent: 100,
        message: 'Done',
        server_id: '123',
        volume_id: '456',
        public_ip: '1.2.3.4',
        ssh_private_key: 'test-private-key',
        token: 'test-token',
        dashboard_url: 'https://example.com/dashboard',
      },
    ]);
    return { user };
  }

  it('updates status to provisioning and calls Go provisioner', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(3000);
    await promise;

    expect(mockApp.db.update).toHaveBeenCalled();
    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'provisioning' })
    );
    expect(mockApp.services.provisioner.provision).toHaveBeenCalled();
  });

  it('throws for invalid plan', async () => {
    // Invalid plan: getPlanById returns undefined
    // Catch block user lookup
    mockApp.db.limit.mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]);

    const invalidData = { ...jobData, plan: 'invalid' as any };

    await expect(provisionWorker(invalidData, mockApp, mockJob)).rejects.toThrow(
      'Invalid plan: invalid'
    );
  });

  it('calls Go provisioner with correct parameters', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(3000);
    await promise;

    expect(mockApp.services.provisioner.provision).toHaveBeenCalledWith({
      instanceId: 'inst_test',
      serverType: 'cx23',
      region: 'hel1',
      volumeSize: 40,
      userData: '',
    });
  });

  it('polls Go service for status updates', async () => {
    const user = { id: 'user_test', email: 'test@test.com' };
    mockApp.db.limit.mockResolvedValueOnce([user]);

    // Two polls: running then done
    setupProvisionerPolling(mockApp, [
      {
        status: 'running',
        step: 'creating_resources',
        percent: 30,
        message: 'Creating resources...',
        server_id: '123',
      },
      {
        status: 'done',
        step: 'complete',
        percent: 100,
        message: 'Done',
        server_id: '123',
        volume_id: '456',
        public_ip: '1.2.3.4',
        ssh_private_key: 'test-private-key',
        token: 'test-token',
        dashboard_url: 'https://example.com/dashboard',
      },
    ]);

    const promise = provisionWorker(jobData, mockApp, mockJob);
    promise.catch(() => {}); // suppress unhandled rejection during timer advance
    await vi.advanceTimersByTimeAsync(3000); // first poll (running)
    await vi.advanceTimersByTimeAsync(3000); // second poll (done)
    await promise;

    expect(mockApp.services.provisioner.getStatus).toHaveBeenCalledTimes(2);
  });

  it('updates DB with resource IDs from Go status', async () => {
    const user = { id: 'user_test', email: 'test@test.com' };
    mockApp.db.limit.mockResolvedValueOnce([user]);

    setupProvisionerPolling(mockApp, [
      {
        status: 'running',
        step: 'creating_resources',
        percent: 30,
        message: 'Creating resources...',
        server_id: '123',
        public_ip: '1.2.3.4',
      },
      {
        status: 'done',
        step: 'complete',
        percent: 100,
        message: 'Done',
        server_id: '123',
        volume_id: '456',
        public_ip: '1.2.3.4',
        ssh_private_key: 'test-private-key',
        token: 'test-token',
        dashboard_url: 'https://example.com/dashboard',
      },
    ]);

    const promise = provisionWorker(jobData, mockApp, mockJob);
    promise.catch(() => {});
    await vi.advanceTimersByTimeAsync(3000); // first poll
    await vi.advanceTimersByTimeAsync(3000); // second poll
    await promise;

    // Check that DB was updated with resource IDs during polling
    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({
        serverId: '123',
        serverIp: '1.2.3.4',
      })
    );
  });

  it('encrypts and stores token on completion', async () => {
    setupHappyPath();

    const { encryptPrivateKey } = await import('../../src/lib/ssh-keys.js');

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(3000);
    await promise;

    // encryptPrivateKey should be called for both the token and ssh_private_key
    expect(encryptPrivateKey).toHaveBeenCalledWith('test-token', expect.any(String));
    expect(encryptPrivateKey).toHaveBeenCalledWith('test-private-key', expect.any(String));

    // DB should be updated with encrypted values and dashboardUrl
    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'running',
        openclawToken: 'iv:authTag:encryptedData',
        sshPrivateKey: 'iv:authTag:encryptedData',
        dashboardUrl: 'https://example.com/dashboard',
      })
    );
  });

  it('sends ready email with dashboard URL', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(3000);
    await promise;

    expect(mockApp.services.email.sendInstanceReadyEmail).toHaveBeenCalledWith(
      'test@test.com',
      'test',
      'https://example.com/dashboard'
    );
  });

  it('throws on provisioning error from Go', async () => {
    // Catch block user lookup
    mockApp.db.limit.mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]);

    setupProvisionerPolling(mockApp, [
      {
        status: 'error',
        step: 'creating_resources',
        percent: 30,
        message: 'Something failed',
        error: 'Hetzner API error: server limit exceeded',
      },
    ]);

    const promise = provisionWorker(jobData, mockApp, mockJob);
    promise.catch(() => {});
    await vi.advanceTimersByTimeAsync(3000);
    await expect(promise).rejects.toThrow('Hetzner API error: server limit exceeded');
  });

  it('sets error status on failure', async () => {
    // Catch block user lookup
    mockApp.db.limit.mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]);

    setupProvisionerPolling(mockApp, [
      {
        status: 'error',
        step: 'creating_resources',
        percent: 30,
        message: 'Failed',
        error: 'something failed',
      },
    ]);

    const promise = provisionWorker(jobData, mockApp, mockJob);
    promise.catch(() => {});
    await vi.advanceTimersByTimeAsync(3000);
    try {
      await promise;
    } catch {
      // expected
    }

    expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
    expect(mockApp.services.email.sendInstanceErrorEmail).toHaveBeenCalledWith(
      'test@test.com',
      'test',
      'something failed'
    );
  });
});
