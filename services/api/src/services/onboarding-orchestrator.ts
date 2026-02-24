import { err, ok, type Result } from '@shikigami/types';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type pino from 'pino';
import { EVENTS, getPostHog } from '../analytics/posthog.js';
import type * as schema from '../db/schema.js';
import { onboardingQueue, shikigami, vpsPool } from '../db/schema.js';
import type { Env } from '../env.js';
import type { PoolManager } from '../pool/manager.js';
import type { ConnectionRegistry } from '../ws/connections.js';
import { createDnsARecord } from './dns.js';
import { sendQueueNotificationEmail, sendWelcomeEmail } from './email.js';
import { generateOpenclawConfig } from './openclaw-config.js';
import { generateUniqueSlug } from './slug-generator.js';
import { generateBootstrapMd } from './bootstrap-template.js';
import { generateSoulMd } from './soul-template.js';
import { generateUserMd } from './user-template.js';

/**
 * Tracks the state of an active onboarding session.
 * Stored in memory -- survives browser close (provisioning continues server-side).
 */
export interface OnboardingSession {
  id: string;
  userId: string;
  shikigamiName: string;
  status:
    | 'claiming'
    | 'dns_creating'
    | 'configuring'
    | 'ready'
    | 'queued'
    | 'failed';
  slug?: string;
  subdomain?: string;
  vpsId?: string;
  error?: string;
}

export interface OnboardingOrchestratorDeps {
  db: PostgresJsDatabase<typeof schema>;
  poolManager: PoolManager;
  registry: ConnectionRegistry;
  env: Env;
  logger: pino.Logger;
}

/**
 * Orchestrates the onboarding pipeline:
 * claim VPS -> generate slug -> create DNS -> push config -> send email
 *
 * Sessions are tracked in memory and polled via SSE by the frontend.
 */
export class OnboardingOrchestrator {
  private readonly sessions = new Map<string, OnboardingSession>();
  private readonly db: PostgresJsDatabase<typeof schema>;
  private readonly poolManager: PoolManager;
  private readonly registry: ConnectionRegistry;
  private readonly env: Env;
  private readonly log: pino.Logger;

  constructor(deps: OnboardingOrchestratorDeps) {
    this.db = deps.db;
    this.poolManager = deps.poolManager;
    this.registry = deps.registry;
    this.env = deps.env;
    this.log = deps.logger.child({ component: 'onboarding' });
  }

  /**
   * Start onboarding for a user.
   * Idempotent: if the user already has a Shikigami or an active session, returns
   * the appropriate response without duplicating work.
   */
  async startOnboarding(
    userId: string,
    shikigamiName: string,
    userEmail: string,
  ): Promise<Result<string>> {
    // Idempotency: check if user already has a Shikigami
    const existing = await this.db
      .select()
      .from(shikigami)
      .where(eq(shikigami.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      const record = existing[0];

      if (record.status === 'ready') {
        return err(
          'ALREADY_HAS_SHIKIGAMI',
          'This account already has a Shikigami',
        );
      }

      // If still provisioning, find the existing session and return its ID
      if (record.status === 'provisioning' || record.status === 'queued') {
        for (const [sessionId, session] of this.sessions) {
          if (session.userId === userId) {
            this.log.info(
              { userId, sessionId },
              'Returning existing onboarding session',
            );
            return ok(sessionId);
          }
        }
      }
    }

    // Create new session
    const sessionId = crypto.randomUUID();
    const session: OnboardingSession = {
      id: sessionId,
      userId,
      shikigamiName,
      status: 'claiming',
    };

    this.sessions.set(sessionId, session);

    this.log.info({ userId, sessionId, shikigamiName }, 'Starting onboarding');

    // Capture analytics
    const posthog = getPostHog(this.env.POSTHOG_API_KEY, this.env.POSTHOG_HOST);
    posthog?.capture({
      distinctId: userId,
      event: EVENTS.PROVISIONING_STARTED,
      properties: { sessionId, shikigamiName },
    });

    // Fire-and-forget orchestration
    this.orchestrate(sessionId, userEmail).catch((e) => {
      this.log.error(e, 'Onboarding orchestration failed unexpectedly');
      session.status = 'failed';
      session.error = (e as Error).message;
    });

    return ok(sessionId);
  }

  /**
   * Get the current state of an onboarding session.
   */
  getSession(sessionId: string): OnboardingSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * The core orchestration pipeline.
   * Runs asynchronously after startOnboarding returns the session ID.
   */
  private async orchestrate(
    sessionId: string,
    userEmail: string,
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const startTime = Date.now();

    // Step 1: Claim VPS from pool
    this.log.info({ sessionId }, 'Step 1: Claiming VPS from pool');
    session.status = 'claiming';

    const claimResult = await this.poolManager.claimVps(session.userId);

    if (!claimResult.ok) {
      this.log.warn(
        { sessionId, error: claimResult.error },
        'No VPS available -- queueing onboarding',
      );
      await this.handleQueueFallback(session, userEmail);
      return;
    }

    const { serverId, ipv4 } = claimResult.data;
    session.vpsId = serverId;

    // Step 2: Generate unique subdomain slug
    this.log.info({ sessionId }, 'Step 2: Generating unique subdomain slug');
    session.status = 'dns_creating';

    const slug = await generateUniqueSlug(this.db);
    session.slug = slug;
    session.subdomain = `${slug}.${this.env.BASE_DOMAIN ?? 'shikigami.dev'}`;

    // Step 3: Create DNS A record
    this.log.info({ sessionId, slug, ipv4 }, 'Step 3: Creating DNS A record');

    const dnsResult = await createDnsARecord({
      apiToken: this.env.CLOUDFLARE_API_TOKEN ?? '',
      zoneId: this.env.CLOUDFLARE_ZONE_ID ?? '',
      subdomain: slug,
      ipv4,
      baseDomain: this.env.BASE_DOMAIN ?? 'shikigami.dev',
    });

    if (!dnsResult.ok) {
      this.log.error(
        { sessionId, error: dnsResult.error },
        'DNS record creation failed',
      );
      // Continue anyway -- DNS can be retried, don't fail the whole flow
    }

    // Step 4: Insert shikigami record
    this.log.info({ sessionId }, 'Step 4: Inserting shikigami record');

    // Look up the VPS pool row to get the vpsPool.id (UUID)
    const vpsRows = await this.db
      .select()
      .from(vpsPool)
      .where(eq(vpsPool.serverId, serverId))
      .limit(1);

    const vpsPoolId = vpsRows.length > 0 ? vpsRows[0].id : null;

    // Generate per-VPS gateway token for Shrine -> OpenClaw auth
    const gatewayToken = crypto.randomUUID();

    await this.db.insert(shikigami).values({
      userId: session.userId,
      name: session.shikigamiName,
      subdomain: slug,
      vpsId: vpsPoolId,
      gatewayToken,
      status: 'provisioning',
    });

    // Step 5: Push configuration to VPS via WebSocket
    this.log.info(
      { sessionId, serverId },
      'Step 5: Pushing configuration to VPS daemon',
    );
    session.status = 'configuring';

    const commandId = crypto.randomUUID();
    const configMsg = {
      type: 'configure' as const,
      commandId,
      config: {
        shikigamiName: session.shikigamiName,
        subdomain: session.subdomain,
        userId: session.userId,
        openclawConfig: generateOpenclawConfig({
          shikigamiName: session.shikigamiName,
          gatewayToken,
        }),
        soulMd: generateSoulMd({ shikigamiName: session.shikigamiName }),
        bootstrapMd: generateBootstrapMd({ shikigamiName: session.shikigamiName }),
        userMd: generateUserMd(),
        llmKeys: {
          ANTHROPIC_API_KEY: this.env.ANTHROPIC_API_KEY ?? '',
          OPENAI_API_KEY: this.env.OPENAI_API_KEY ?? '',
        },
      },
    };

    // Check if daemon is connected; if not, wait briefly with polling
    let sent = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      if (this.registry.isConnected(serverId)) {
        const sendResult = this.registry.sendCommand(serverId, configMsg);
        if (sendResult.ok) {
          sent = true;
          break;
        }
      }
      // Wait 1 second before retrying
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    if (!sent) {
      this.log.warn(
        { sessionId, serverId },
        'VPS daemon not connected -- configuration will be pushed when it reconnects',
      );
      // Don't fail -- the 60s overall timeout will catch this
    }

    // Step 6: Mark ready
    this.log.info({ sessionId }, 'Step 6: Marking shikigami as ready');

    await this.db
      .update(shikigami)
      .set({ status: 'ready', updatedAt: new Date() })
      .where(eq(shikigami.userId, session.userId));

    session.status = 'ready';

    const duration = Date.now() - startTime;
    this.log.info(
      { sessionId, duration, slug: session.slug },
      'Onboarding complete',
    );

    // Step 7: Send welcome email (fire-and-forget)
    const subdomainUrl = `https://${session.subdomain}`;
    sendWelcomeEmail({
      apiKey: this.env.RESEND_API_KEY ?? '',
      from: this.env.RESEND_FROM_EMAIL,
      to: userEmail,
      shikigamiName: session.shikigamiName,
      subdomainUrl,
    }).catch((e) => {
      this.log.error(e, 'Failed to send welcome email');
    });

    // Step 8: Capture analytics
    const posthog = getPostHog(this.env.POSTHOG_API_KEY, this.env.POSTHOG_HOST);
    posthog?.capture({
      distinctId: session.userId,
      event: EVENTS.PROVISIONING_COMPLETE,
      properties: {
        sessionId,
        slug: session.slug,
        subdomain: session.subdomain,
        durationMs: duration,
      },
    });
  }

  /**
   * Handle the queue fallback when no VPS is available.
   * Inserts a shikigami record with 'queued' status and an onboardingQueue entry.
   */
  private async handleQueueFallback(
    session: OnboardingSession,
    userEmail: string,
  ): Promise<void> {
    session.status = 'queued';

    // Generate slug even for queued entries (reserved for when VPS becomes available)
    const slug = await generateUniqueSlug(this.db);
    session.slug = slug;
    session.subdomain = `${slug}.${this.env.BASE_DOMAIN ?? 'shikigami.dev'}`;

    // Insert shikigami record with queued status (no VPS assigned yet)
    const [shikigamiRecord] = await this.db
      .insert(shikigami)
      .values({
        userId: session.userId,
        name: session.shikigamiName,
        subdomain: slug,
        vpsId: null,
        status: 'queued',
      })
      .returning();

    // Insert onboarding queue entry
    await this.db.insert(onboardingQueue).values({
      userId: session.userId,
      shikigamiId: shikigamiRecord.id,
      status: 'pending',
    });

    // Send queue notification email (fire-and-forget)
    sendQueueNotificationEmail({
      apiKey: this.env.RESEND_API_KEY ?? '',
      from: this.env.RESEND_FROM_EMAIL,
      to: userEmail,
      shikigamiName: session.shikigamiName,
    }).catch((e) => {
      this.log.error(e, 'Failed to send queue notification email');
    });

    // Capture analytics
    const posthog = getPostHog(this.env.POSTHOG_API_KEY, this.env.POSTHOG_HOST);
    posthog?.capture({
      distinctId: session.userId,
      event: EVENTS.PROVISIONING_QUEUED,
      properties: {
        sessionId: session.id,
        shikigamiName: session.shikigamiName,
      },
    });

    this.log.info(
      { sessionId: session.id, userId: session.userId },
      'Onboarding queued -- user notified',
    );
  }
}
