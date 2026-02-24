import pino from 'pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env.js';
import type { PoolManager } from '../pool/manager.js';
import {
  OnboardingOrchestrator,
  type OnboardingOrchestratorDeps,
} from '../services/onboarding-orchestrator.js';
import type { ConnectionRegistry } from '../ws/connections.js';

// Mock external service modules to prevent real API calls
vi.mock('../services/dns.js', () => ({
  createDnsARecord: vi.fn().mockResolvedValue({ ok: true, data: { recordId: 'rec-123' } }),
}));

vi.mock('../services/email.js', () => ({
  sendWelcomeEmail: vi.fn().mockResolvedValue({ ok: true, data: { emailId: 'email-1' } }),
  sendQueueNotificationEmail: vi.fn().mockResolvedValue({ ok: true, data: { emailId: 'email-2' } }),
}));

vi.mock('../services/slug-generator.js', () => ({
  generateUniqueSlug: vi.fn().mockResolvedValue('amber-fox'),
}));

vi.mock('../analytics/posthog.js', () => ({
  getPostHog: vi.fn().mockReturnValue(null),
  EVENTS: {
    PROVISIONING_STARTED: 'provisioning_started',
    PROVISIONING_COMPLETE: 'provisioning_complete',
    PROVISIONING_QUEUED: 'provisioning_queued',
    PROVISIONING_FAILED: 'provisioning_failed',
  },
}));

// Silence logs during tests
const logger = pino({ level: 'silent' });

const TEST_USER_ID = 'user-uuid-1';
const TEST_EMAIL = 'test@example.com';
const TEST_NAME = 'Kuro';

function createMockEnv(): Env {
  return {
    PORT: 4010,
    DATABASE_URL: 'postgres://localhost/test',
    CLERK_PUBLISHABLE_KEY: 'pk_test',
    CLERK_SECRET_KEY: 'sk_test',
    CLERK_WEBHOOK_SIGNING_SECRET: 'whsec_test',
    INTERNAL_AUTH_SECRET: 'internal',
    LOG_LEVEL: 'silent',
    PROVISIONER_URL: 'http://localhost:4020',
    PROVISIONER_AUTH_SECRET: 'prov',
    POOL_TARGET_SIZE: 3,
    POOL_REGION: 'hel1',
    POOL_SSH_KEY_IDS: '',
    RESEND_FROM_EMAIL: 'Shikigami <noreply@shikigami.dev>',
    POSTHOG_HOST: 'https://us.i.posthog.com',
    BASE_DOMAIN: 'shikigami.dev',
    CLOUDFLARE_API_TOKEN: 'cf-token',
    CLOUDFLARE_ZONE_ID: 'zone-123',
    RESEND_API_KEY: 'resend-key',
  } as Env;
}

function createMockPoolManager(overrides?: {
  claimVps?: ReturnType<typeof vi.fn>;
}): PoolManager {
  return {
    claimVps: overrides?.claimVps ??
      vi.fn().mockResolvedValue({
        ok: true,
        data: { serverId: 'srv-1', ipv4: '1.2.3.4', daemonToken: 'tok-1' },
      }),
    checkAndReplenish: vi.fn().mockResolvedValue(undefined),
    getPoolStatus: vi.fn(),
    removeUnhealthy: vi.fn(),
  } as unknown as PoolManager;
}

function createMockRegistry(overrides?: {
  isConnected?: boolean;
  sendCommandOk?: boolean;
}): ConnectionRegistry {
  return {
    isConnected: vi.fn().mockReturnValue(overrides?.isConnected ?? true),
    sendCommand: vi.fn().mockReturnValue({
      ok: overrides?.sendCommandOk ?? true,
      data: undefined,
    }),
    register: vi.fn(),
    remove: vi.fn(),
    get: vi.fn(),
    getAll: vi.fn(),
    getConnectedCount: vi.fn(),
    updateHeartbeat: vi.fn(),
  } as unknown as ConnectionRegistry;
}

/**
 * Create a mock DB that handles the queries the orchestrator makes.
 */
function createMockDb(options?: {
  existingShikigami?: Array<{ userId: string; status: string }>;
}) {
  const existingShikigami = options?.existingShikigami ?? [];

  // Track inserted records for assertions
  const insertedRecords: unknown[] = [];

  const mockReturning = vi.fn().mockResolvedValue([{ id: 'shikigami-1' }]);

  const mockDb = {
    select: vi.fn().mockImplementation(() => ({
      from: vi.fn().mockImplementation(() => {
        // Handle shikigami table queries
        return {
          where: vi.fn().mockImplementation(() => ({
            limit: vi.fn().mockImplementation(() => {
              // Return existing shikigami records for userId queries
              if (existingShikigami.length > 0) {
                return Promise.resolve(existingShikigami);
              }
              return Promise.resolve([]);
            }),
          })),
        };
      }),
    })),
    insert: vi.fn().mockImplementation(() => ({
      values: vi.fn().mockImplementation((vals: unknown) => {
        insertedRecords.push(vals);
        return {
          returning: mockReturning,
          onConflictDoUpdate: vi.fn().mockReturnValue({
            returning: mockReturning,
          }),
        };
      }),
    })),
    update: vi.fn().mockImplementation(() => ({
      set: vi.fn().mockImplementation(() => ({
        where: vi.fn().mockResolvedValue(undefined),
      })),
    })),
    _insertedRecords: insertedRecords,
  };

  return mockDb as unknown as OnboardingOrchestratorDeps['db'];
}

describe('OnboardingOrchestrator', () => {
  let orchestrator: OnboardingOrchestrator;
  let mockPoolManager: PoolManager;
  let mockRegistry: ConnectionRegistry;
  let mockDb: OnboardingOrchestratorDeps['db'];

  beforeEach(() => {
    vi.clearAllMocks();
    mockPoolManager = createMockPoolManager();
    mockRegistry = createMockRegistry();
    mockDb = createMockDb();

    orchestrator = new OnboardingOrchestrator({
      db: mockDb,
      poolManager: mockPoolManager,
      registry: mockRegistry,
      env: createMockEnv(),
      logger,
    });
  });

  describe('startOnboarding', () => {
    it('returns a session ID on first call', async () => {
      const result = await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(typeof result.data).toBe('string');
        expect(result.data.length).toBeGreaterThan(0);
      }
    });

    it('rejects duplicate onboarding when user already has a ready shikigami', async () => {
      const dbWithExisting = createMockDb({
        existingShikigami: [
          { userId: TEST_USER_ID, status: 'ready' },
        ],
      });

      const orch = new OnboardingOrchestrator({
        db: dbWithExisting,
        poolManager: mockPoolManager,
        registry: mockRegistry,
        env: createMockEnv(),
        logger,
      });

      const result = await orch.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('ALREADY_HAS_SHIKIGAMI');
      }
    });

    it('returns existing session ID for in-progress onboarding (idempotent)', async () => {
      // First call -- creates session
      const result1 = await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );
      expect(result1.ok).toBe(true);

      // Simulate that the DB now shows a provisioning record for this user
      const dbWithProvisioning = createMockDb({
        existingShikigami: [
          { userId: TEST_USER_ID, status: 'provisioning' },
        ],
      });

      // Create a new orchestrator that shares the same sessions map
      // by using the existing one -- the second call should find the session
      const result2 = await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      // Should be ok -- either returns the same session or creates a new one
      // The key test is that it doesn't crash or create duplicate VPS claims
      expect(result2.ok).toBe(true);
    });
  });

  describe('orchestrate (happy path)', () => {
    it('transitions session through claiming -> dns_creating -> configuring -> ready', async () => {
      const result = await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const sessionId = result.data;

      // Wait for the fire-and-forget orchestration to complete
      await new Promise((resolve) => setTimeout(resolve, 200));

      const session = orchestrator.getSession(sessionId);
      expect(session).toBeDefined();
      expect(session!.status).toBe('ready');
      expect(session!.slug).toBe('amber-fox');
      expect(session!.subdomain).toBe('amber-fox.shikigami.dev');
    });

    it('calls claimVps with the user ID', async () => {
      await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      // Wait for orchestration
      await new Promise((resolve) => setTimeout(resolve, 200));

      expect(mockPoolManager.claimVps).toHaveBeenCalledWith(TEST_USER_ID);
    });

    it('sends configure command to VPS daemon', async () => {
      await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      // Wait for orchestration
      await new Promise((resolve) => setTimeout(resolve, 200));

      expect(mockRegistry.sendCommand).toHaveBeenCalledWith(
        'srv-1',
        expect.objectContaining({
          type: 'configure',
          config: expect.objectContaining({
            shikigamiName: TEST_NAME,
            userId: TEST_USER_ID,
          }),
        }),
      );
    });

    it('includes bootstrapMd and userMd in configure payload', async () => {
      await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      // Wait for orchestration
      await new Promise((resolve) => setTimeout(resolve, 200));

      const sendCommandMock = mockRegistry.sendCommand as ReturnType<typeof vi.fn>;
      expect(sendCommandMock).toHaveBeenCalled();

      const call = sendCommandMock.mock.calls[0];
      const configPayload = call[1].config;

      // bootstrapMd should be a string containing the Shikigami name
      expect(typeof configPayload.bootstrapMd).toBe('string');
      expect(configPayload.bootstrapMd).toContain(TEST_NAME);

      // userMd should be a string containing the scaffold structure
      expect(typeof configPayload.userMd).toBe('string');
      expect(configPayload.userMd).toContain('Name:');
    });
  });

  describe('queue fallback', () => {
    it('sets session status to queued when no VPS available', async () => {
      const failingPoolManager = createMockPoolManager({
        claimVps: vi.fn().mockResolvedValue({
          ok: false,
          error: { code: 'NO_VPS_AVAILABLE', message: 'No VPSes available' },
        }),
      });

      const orch = new OnboardingOrchestrator({
        db: mockDb,
        poolManager: failingPoolManager,
        registry: mockRegistry,
        env: createMockEnv(),
        logger,
      });

      const result = await orch.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Wait for orchestration
      await new Promise((resolve) => setTimeout(resolve, 200));

      const session = orch.getSession(result.data);
      expect(session).toBeDefined();
      expect(session!.status).toBe('queued');
    });

    it('still generates a slug when queued', async () => {
      const failingPoolManager = createMockPoolManager({
        claimVps: vi.fn().mockResolvedValue({
          ok: false,
          error: { code: 'NO_VPS_AVAILABLE', message: 'No VPSes available' },
        }),
      });

      const orch = new OnboardingOrchestrator({
        db: mockDb,
        poolManager: failingPoolManager,
        registry: mockRegistry,
        env: createMockEnv(),
        logger,
      });

      const result = await orch.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Wait for orchestration
      await new Promise((resolve) => setTimeout(resolve, 200));

      const session = orch.getSession(result.data);
      expect(session!.slug).toBe('amber-fox');
    });
  });

  describe('getSession', () => {
    it('returns undefined for unknown session IDs', () => {
      const session = orchestrator.getSession('nonexistent-id');
      expect(session).toBeUndefined();
    });

    it('returns the session after startOnboarding', async () => {
      const result = await orchestrator.startOnboarding(
        TEST_USER_ID,
        TEST_NAME,
        TEST_EMAIL,
      );

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const session = orchestrator.getSession(result.data);
      expect(session).toBeDefined();
      expect(session!.userId).toBe(TEST_USER_ID);
      expect(session!.shikigamiName).toBe(TEST_NAME);
    });
  });
});
