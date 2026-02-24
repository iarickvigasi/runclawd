import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  clerkId: text('clerk_id').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * VPS lifecycle status enum.
 * provisioning -> warming -> available -> assigned -> unhealthy -> deleting
 */
export const vpsStatusEnum = pgEnum('vps_status', [
  'provisioning',
  'warming',
  'available',
  'assigned',
  'unhealthy',
  'deleting',
]);

/**
 * VPS pool table.
 * Tracks all VPSes in the pre-warmed pool and their lifecycle state.
 */
export const vpsPool = pgTable('vps_pool', {
  id: uuid('id').defaultRandom().primaryKey(),
  serverId: text('server_id').notNull(),
  provider: text('provider').notNull(),
  ipv4: text('ipv4'),
  region: text('region').notNull(),
  status: vpsStatusEnum('status').notNull().default('provisioning'),
  userId: uuid('user_id').references(() => users.id),
  snapshotId: text('snapshot_id').notNull(),
  jobId: text('job_id'),
  daemonToken: text('daemon_token').notNull().unique(),
  lastHeartbeat: timestamp('last_heartbeat'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  assignedAt: timestamp('assigned_at'),
});

/**
 * Shikigami table -- one per user (enforced at app level, not DB constraint).
 * Links a user to their named agent, subdomain, and VPS.
 */
export const shikigami = pgTable('shikigami', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  name: text('name').notNull(), // Display name, freeform, max 30 chars enforced at app level
  subdomain: text('subdomain').notNull().unique(), // Auto-generated slug (e.g., "amber-fox")
  vpsId: uuid('vps_id').references(() => vpsPool.id), // Nullable -- null when queued
  gatewayToken: text('gateway_token'), // Per-VPS token for Shrine -> OpenClaw gateway auth
  status: text('status').notNull().default('provisioning'), // provisioning | ready | queued | failed
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Onboarding queue -- for users whose VPS wasn't immediately available.
 * Tracks queued onboarding requests until a VPS becomes available.
 */
export const onboardingQueue = pgTable('onboarding_queue', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  shikigamiId: uuid('shikigami_id')
    .references(() => shikigami.id)
    .notNull(),
  status: text('status').notNull().default('pending'), // pending | processing | completed | failed
  notifiedAt: timestamp('notified_at'), // Set when queue notification email sent
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
