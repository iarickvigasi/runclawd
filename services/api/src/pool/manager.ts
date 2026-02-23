import { type Result, err, ok } from '@shikigami/types';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type pino from 'pino';
import type * as schema from '../db/schema.js';
import { vpsPool } from '../db/schema.js';
import type { ProvisionerClient } from './provisioner-client.js';

/**
 * Configuration for the VPS pool manager.
 */
export interface PoolConfig {
  targetSize: number;
  snapshotId: string;
  region: string;
  sshKeyIds: string[];
}

/**
 * Pool status counts by VPS state.
 */
export interface PoolStatus {
  total: number;
  available: number;
  provisioning: number;
  warming: number;
  assigned: number;
  unhealthy: number;
}

/**
 * Manages the pre-warmed VPS pool.
 * Handles replenishment, claiming, and lifecycle of pooled VPSes.
 */
export class PoolManager {
  private readonly db: PostgresJsDatabase<typeof schema>;
  private readonly provisionerClient: ProvisionerClient;
  private readonly config: PoolConfig;
  private readonly log: pino.Logger;

  constructor(
    db: PostgresJsDatabase<typeof schema>,
    provisionerClient: ProvisionerClient,
    config: PoolConfig,
    logger: pino.Logger,
  ) {
    this.db = db;
    this.provisionerClient = provisionerClient;
    this.config = config;
    this.log = logger.child({ component: 'pool-manager' });
  }

  /**
   * Check pool level and create VPSes to reach target size.
   * Counts VPSes in 'available', 'provisioning', or 'warming' states.
   */
  async checkAndReplenish(): Promise<void> {
    const activeStatuses = ['available', 'provisioning', 'warming'] as const;

    const rows = await this.db
      .select({ count: count() })
      .from(vpsPool)
      .where(inArray(vpsPool.status, [...activeStatuses]));

    const currentCount = rows[0]?.count ?? 0;
    const deficit = this.config.targetSize - currentCount;

    if (deficit <= 0) {
      this.log.info(
        { currentCount, targetSize: this.config.targetSize },
        'Pool at or above target size -- no replenishment needed',
      );
      return;
    }

    this.log.info(
      { currentCount, targetSize: this.config.targetSize, deficit },
      'Pool below target -- starting replenishment',
    );

    let created = 0;
    let failures = 0;

    for (let i = 0; i < deficit; i++) {
      const daemonToken = crypto.randomUUID();
      const serverName = `shikigami-pool-${Date.now()}-${i}`;

      // Cloud-init userData that writes daemon config on first boot
      const userData = [
        '#!/bin/bash',
        'mkdir -p /etc/shikigami',
        `cat > /etc/shikigami/daemon.env << 'ENVEOF'`,
        `DAEMON_TOKEN=${daemonToken}`,
        `CENTRAL_API_URL=${process.env.CENTRAL_API_URL ?? 'https://api.shikigami.dev'}`,
        `SERVER_ID=${serverName}`,
        'ENVEOF',
        'chmod 600 /etc/shikigami/daemon.env',
      ].join('\n');

      const result = await this.provisionerClient.createServer({
        name: serverName,
        region: this.config.region,
        sshKeyIds: this.config.sshKeyIds,
        snapshotId: this.config.snapshotId,
        labels: { role: 'pool', status: 'warming' },
        userData,
      });

      if (!result.ok) {
        failures++;
        this.log.error(
          { error: result.error, serverName },
          'Failed to create pool VPS -- continuing with remaining',
        );
        continue;
      }

      // Insert row into vps_pool
      await this.db.insert(vpsPool).values({
        serverId: result.data.serverId,
        provider: 'hetzner',
        region: this.config.region,
        status: 'provisioning',
        snapshotId: this.config.snapshotId,
        jobId: result.data.jobId,
        daemonToken,
      });

      created++;
      this.log.info(
        {
          serverId: result.data.serverId,
          jobId: result.data.jobId,
        },
        'Pool VPS created',
      );
    }

    this.log.info(
      { created, failures, deficit },
      'Pool replenishment complete',
    );
  }

  /**
   * Claim a VPS from the pool for a user.
   * Takes the oldest available VPS, marks it as assigned.
   * If no VPS available on primary (Hetzner), attempts on-demand fallback
   * via DigitalOcean per user decision.
   */
  async claimVps(
    userId: string,
  ): Promise<
    Result<{ serverId: string; ipv4: string; daemonToken: string }>
  > {
    // Find oldest available VPS
    const available = await this.db
      .select()
      .from(vpsPool)
      .where(eq(vpsPool.status, 'available'))
      .orderBy(asc(vpsPool.createdAt))
      .limit(1);

    if (available.length === 0) {
      this.log.warn(
        'No available VPSes in pool -- attempting on-demand fallback',
      );

      // Attempt on-demand fallback via DigitalOcean
      const fallbackResult = await this.createFallbackVps(userId);
      if (!fallbackResult.ok) {
        return err(
          'NO_VPS_AVAILABLE',
          'No VPSes available in pool and fallback creation failed',
        );
      }

      // Fire-and-forget replenishment after fallback
      this.checkAndReplenish().catch((e) => {
        this.log.error(e, 'Background replenishment after fallback failed');
      });

      return fallbackResult;
    }

    const vps = available[0];

    // Mark as assigned
    await this.db
      .update(vpsPool)
      .set({
        status: 'assigned',
        userId,
        assignedAt: new Date(),
      })
      .where(eq(vpsPool.id, vps.id));

    this.log.info(
      { serverId: vps.serverId, userId },
      'VPS claimed from pool',
    );

    // Fire-and-forget replenishment after claim
    this.checkAndReplenish().catch((e) => {
      this.log.error(e, 'Background replenishment after claim failed');
    });

    return ok({
      serverId: vps.serverId,
      ipv4: vps.ipv4 ?? '',
      daemonToken: vps.daemonToken,
    });
  }

  /**
   * Get pool status counts grouped by VPS state.
   */
  async getPoolStatus(): Promise<PoolStatus> {
    const rows = await this.db
      .select({
        status: vpsPool.status,
        count: count(),
      })
      .from(vpsPool)
      .groupBy(vpsPool.status);

    const statusCounts: PoolStatus = {
      total: 0,
      available: 0,
      provisioning: 0,
      warming: 0,
      assigned: 0,
      unhealthy: 0,
    };

    for (const row of rows) {
      const c = row.count;
      statusCounts.total += c;
      switch (row.status) {
        case 'available':
          statusCounts.available = c;
          break;
        case 'provisioning':
          statusCounts.provisioning = c;
          break;
        case 'warming':
          statusCounts.warming = c;
          break;
        case 'assigned':
          statusCounts.assigned = c;
          break;
        case 'unhealthy':
          statusCounts.unhealthy = c;
          break;
      }
    }

    return statusCounts;
  }

  /**
   * Remove an unhealthy VPS from the pool.
   * Sets status to 'deleting', calls provisioner to delete, then removes the DB row.
   */
  async removeUnhealthy(serverId: string): Promise<Result<void>> {
    // Mark as deleting
    await this.db
      .update(vpsPool)
      .set({ status: 'deleting' })
      .where(eq(vpsPool.serverId, serverId));

    // Call provisioner to delete
    const deleteResult =
      await this.provisionerClient.deleteServer(serverId);

    if (!deleteResult.ok) {
      this.log.error(
        { serverId, error: deleteResult.error },
        'Failed to delete VPS via provisioner',
      );
      return err(
        'DELETE_FAILED',
        `Failed to delete server ${serverId}: ${deleteResult.error.message}`,
      );
    }

    // Remove row from DB
    await this.db
      .delete(vpsPool)
      .where(eq(vpsPool.serverId, serverId));

    this.log.info({ serverId }, 'Unhealthy VPS removed from pool');
    return ok(undefined);
  }

  /**
   * Create an on-demand VPS via DigitalOcean as fallback.
   * Per user decision: "Fallback pool is on-demand only -- no idle warm VPSes on fallback provider"
   */
  private async createFallbackVps(
    userId: string,
  ): Promise<
    Result<{ serverId: string; ipv4: string; daemonToken: string }>
  > {
    const daemonToken = crypto.randomUUID();
    const serverName = `shikigami-fallback-${Date.now()}`;

    const userData = [
      '#!/bin/bash',
      'mkdir -p /etc/shikigami',
      `cat > /etc/shikigami/daemon.env << 'ENVEOF'`,
      `DAEMON_TOKEN=${daemonToken}`,
      `CENTRAL_API_URL=${process.env.CENTRAL_API_URL ?? 'https://api.shikigami.dev'}`,
      `SERVER_ID=${serverName}`,
      'ENVEOF',
      'chmod 600 /etc/shikigami/daemon.env',
    ].join('\n');

    const result = await this.provisionerClient.createServer({
      name: serverName,
      region: this.config.region,
      sshKeyIds: this.config.sshKeyIds,
      snapshotId: this.config.snapshotId,
      labels: { role: 'fallback', provider: 'digitalocean' },
      userData,
    });

    if (!result.ok) {
      this.log.error(
        { error: result.error },
        'Fallback VPS creation failed',
      );
      return err(
        'FALLBACK_FAILED',
        `Fallback VPS creation failed: ${result.error.message}`,
      );
    }

    // Insert row with assigned status directly
    await this.db.insert(vpsPool).values({
      serverId: result.data.serverId,
      provider: 'digitalocean',
      region: this.config.region,
      status: 'assigned',
      snapshotId: this.config.snapshotId,
      jobId: result.data.jobId,
      daemonToken,
      userId,
      assignedAt: new Date(),
    });

    this.log.info(
      { serverId: result.data.serverId, userId },
      'Fallback VPS created and assigned',
    );

    return ok({
      serverId: result.data.serverId,
      ipv4: '',
      daemonToken,
    });
  }
}
