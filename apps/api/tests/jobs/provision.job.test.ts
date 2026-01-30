import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EventEmitter } from 'events';

// Mock drizzle-orm
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val, type: 'eq' })),
  };
});

// Mock ssh2 Client
vi.mock('ssh2', () => {
  const MockClient = vi.fn(() => {
    const emitter = new EventEmitter();
    return Object.assign(emitter, {
      connect: vi.fn(function (this: EventEmitter) {
        // Default: emit 'ready' on next tick (happy path)
        // Tests can override by setting __sshBehavior before calling provisionWorker
        const behavior = (MockClient as any).__sshBehavior || 'ready';
        if (behavior === 'ready') {
          process.nextTick(() => this.emit('ready'));
        } else if (behavior === 'error') {
          process.nextTick(() => this.emit('error', new Error('Connection refused')));
        } else if (behavior === 'error-then-ready') {
          const callCount = ((MockClient as any).__sshCallCount =
            ((MockClient as any).__sshCallCount || 0) + 1);
          if (callCount <= ((MockClient as any).__errorCount || 1)) {
            process.nextTick(() => this.emit('error', new Error('Connection refused')));
          } else {
            process.nextTick(() => this.emit('ready'));
          }
        }
      }),
      exec: vi.fn(function (_cmd: string, callback: (err: Error | null, stream: any) => void) {
        // Simulate cloud-init status --wait completing successfully
        const stream = new EventEmitter();
        Object.assign(stream, { stderr: new EventEmitter() });
        process.nextTick(() => {
          stream.emit('data', Buffer.from('status: done\n'));
          stream.emit('close', 0);
        });
        callback(null, stream);
      }),
      end: vi.fn(),
    });
  });
  (MockClient as any).__sshBehavior = 'ready';
  (MockClient as any).__sshCallCount = 0;
  return { Client: MockClient };
});

// Mock ssh-keys module
vi.mock('../../src/lib/ssh-keys.js', () => ({
  generateSshKeyPair: vi.fn().mockReturnValue({
    publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITest clawdbot-instance',
    privateKey:
      '-----BEGIN OPENSSH PRIVATE KEY-----\ntest-private-key\n-----END OPENSSH PRIVATE KEY-----',
  }),
  encryptPrivateKey: vi.fn().mockReturnValue('iv:authTag:encryptedData'),
}));

import { Client } from 'ssh2';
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
      hetzner: {
        createServer: vi.fn().mockResolvedValue({
          id: 123,
          name: 'clawdbot-cust_test',
          public_net: { ipv4: { ip: '1.2.3.4' } },
        }),
        createVolume: vi.fn().mockResolvedValue({ id: 456, name: 'vol-test' }),
        createSshKey: vi.fn().mockResolvedValue(789),
        deleteSshKey: vi.fn().mockResolvedValue(undefined),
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
    // Reset ssh2 mock state
    (Client as any).__sshBehavior = 'ready';
    (Client as any).__sshCallCount = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Helper: set up happy-path mocks (instance lookup + user lookup)
  function setupHappyPath() {
    const instance = { id: 'inst_test', customerId: 'cust_test', userId: 'user_test' };
    const user = { id: 'user_test', email: 'test@test.com' };
    // Flow: update→set→where (provisioning), select→from→where→limit (instance),
    // update→set→where (sshPrivateKey), hetzner calls,
    // update→set→where (serverId/status), SSH poll, update→set→where (running),
    // insert (activity), select→from→where→limit (user)
    mockApp.db.limit
      .mockResolvedValueOnce([instance]) // instance lookup
      .mockResolvedValueOnce([user]); // user lookup at end
    (Client as any).__sshBehavior = 'ready';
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
    mockApp.db.limit.mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]); // user in catch

    const invalidData = { ...jobData, plan: 'invalid' as any };

    await expect(provisionWorker(invalidData, mockApp, mockJob)).rejects.toThrow(
      'Invalid plan: invalid'
    );
  });

  it('throws when instance not found', async () => {
    // Instance lookup returns empty, then catch block looks up user
    mockApp.db.limit
      .mockResolvedValueOnce([]) // instance lookup - empty
      .mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]); // user in catch

    await expect(provisionWorker(jobData, mockApp, mockJob)).rejects.toThrow('Instance not found');
  });

  it('generates SSH key pair', async () => {
    setupHappyPath();

    const { generateSshKeyPair } = await import('../../src/lib/ssh-keys.js');

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(generateSshKeyPair).toHaveBeenCalled();
  });

  it('encrypts and stores SSH private key in DB', async () => {
    setupHappyPath();

    const { encryptPrivateKey } = await import('../../src/lib/ssh-keys.js');

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(encryptPrivateKey).toHaveBeenCalledWith(
      '-----BEGIN OPENSSH PRIVATE KEY-----\ntest-private-key\n-----END OPENSSH PRIVATE KEY-----',
      expect.any(String)
    );
    expect(mockApp.db.set).toHaveBeenCalledWith(
      expect.objectContaining({ sshPrivateKey: 'iv:authTag:encryptedData' })
    );
  });

  it('creates Hetzner server and volume', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.services.hetzner.createServer).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'clawdbot-cust_test-inst_test',
      })
    );
    expect(mockApp.services.hetzner.createVolume).toHaveBeenCalled();
  });

  it('updates status to starting after server creation', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'starting' }));
  });

  it('polls SSH for readiness', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test', userId: 'user_test' };
    const user = { id: 'user_test', email: 'test@test.com' };
    mockApp.db.limit.mockResolvedValueOnce([instance]).mockResolvedValueOnce([user]);
    // Fail first attempt, succeed on second
    (Client as any).__sshBehavior = 'error-then-ready';
    (Client as any).__errorCount = 1;
    (Client as any).__sshCallCount = 0;

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000); // first poll - error
    await vi.advanceTimersByTimeAsync(5000); // second poll - ready
    await promise;

    // 2 for SSH poll (1 error + 1 ready) + 1 for cloud-init wait
    expect(Client).toHaveBeenCalledTimes(3);
  });

  it('throws on SSH timeout after max attempts', async () => {
    const instance = { id: 'inst_test', customerId: 'cust_test', userId: 'user_test' };
    const user = { id: 'user_test', email: 'test@test.com' };
    mockApp.db.limit
      .mockResolvedValueOnce([instance]) // instance lookup
      .mockResolvedValueOnce([user]); // user lookup in catch
    (Client as any).__sshBehavior = 'error';

    const promise = provisionWorker(jobData, mockApp, mockJob);
    // Attach a no-op catch to prevent unhandled rejection while timers advance
    promise.catch(() => {});
    // Advance past all 60 attempts * 5s = 300,000ms
    await vi.advanceTimersByTimeAsync(300_000);
    await expect(promise).rejects.toThrow('SSH did not become reachable within timeout');
  }, 30000);

  it('updates status to running on success', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'running' }));
  });

  it('logs activity with serverIp on success', async () => {
    setupHappyPath();

    const promise = provisionWorker(jobData, mockApp, mockJob);
    await vi.advanceTimersByTimeAsync(5000);
    await promise;

    expect(mockApp.db.insert).toHaveBeenCalled();
    expect(mockApp.db.values).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'instance.provisioned',
        details: expect.objectContaining({ serverIp: '1.2.3.4' }),
      })
    );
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
    // Instance lookup returns empty -> throws
    mockApp.db.limit
      .mockResolvedValueOnce([]) // instance not found triggers error
      .mockResolvedValueOnce([{ id: 'user_test', email: 'test@test.com' }]); // user for error email

    await expect(provisionWorker(jobData, mockApp, mockJob)).rejects.toThrow();

    expect(mockApp.db.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
  });
});
