import { relations } from 'drizzle-orm';
import { pgTable, text, timestamp, boolean, jsonb, pgEnum } from 'drizzle-orm/pg-core';

// Enums
export const instanceStatusEnum = pgEnum('instance_status', [
  'pending',
  'provisioning',
  'starting',
  'running',
  'stopping',
  'stopped',
  'error',
  'deprovisioning',
]);

export const planTypeEnum = pgEnum('plan_type', ['starter', 'pro', 'enterprise']);

export const subscriptionStatusEnum = pgEnum('subscription_status', [
  'active',
  'canceled',
  'past_due',
  'trialing',
  'paused',
]);

export const activityActionEnum = pgEnum('activity_action', [
  'instance.created',
  'instance.started',
  'instance.stopped',
  'instance.restarted',
  'instance.deleted',
  'instance.provisioned',
  'instance.error',
  'terminal.connected',
  'terminal.disconnected',
  'backup.started',
  'backup.completed',
  'backup.failed',
]);

// Tables
export const users = pgTable('users', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clerkId: text('clerk_id').notNull().unique(),
  email: text('email').notNull(),
  stripeCustomerId: text('stripe_customer_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const instances = pgTable('instances', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  customerId: text('customer_id').notNull(),
  plan: planTypeEnum('plan').notNull(),
  status: instanceStatusEnum('status').notNull().default('pending'),
  serverId: text('server_id'),
  volumeId: text('volume_id'),
  serverIp: text('server_ip'),
  sshPrivateKey: text('ssh_private_key'),
  openclawToken: text('openclaw_token'),
  dashboardUrl: text('dashboard_url'),
  provisionedAt: timestamp('provisioned_at', { withTimezone: true }),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const subscriptions = pgTable('subscriptions', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  instanceId: text('instance_id')
    .notNull()
    .references(() => instances.id, { onDelete: 'cascade' }),
  stripeSubscriptionId: text('stripe_subscription_id').notNull().unique(),
  status: subscriptionStatusEnum('status').notNull().default('active'),
  currentPeriodStart: timestamp('current_period_start', { withTimezone: true }).notNull(),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const activityLogs = pgTable('activity_logs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  instanceId: text('instance_id')
    .notNull()
    .references(() => instances.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  action: activityActionEnum('action').notNull(),
  details: jsonb('details'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  instances: many(instances),
  subscriptions: many(subscriptions),
  activityLogs: many(activityLogs),
}));

export const instancesRelations = relations(instances, ({ one, many }) => ({
  user: one(users, {
    fields: [instances.userId],
    references: [users.id],
  }),
  subscription: one(subscriptions),
  activityLogs: many(activityLogs),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, {
    fields: [subscriptions.userId],
    references: [users.id],
  }),
  instance: one(instances, {
    fields: [subscriptions.instanceId],
    references: [instances.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  instance: one(instances, {
    fields: [activityLogs.instanceId],
    references: [instances.id],
  }),
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));

// Type exports
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Instance = typeof instances.$inferSelect;
export type NewInstance = typeof instances.$inferInsert;
export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type NewActivityLog = typeof activityLogs.$inferInsert;
