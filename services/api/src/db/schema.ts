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
