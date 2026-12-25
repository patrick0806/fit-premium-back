import { sql } from 'drizzle-orm';
import { pgEnum, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organization';

export enum SubscriptionStatus {
  TRIAL = 'TRIAL',
  ACTIVE = 'ACTIVE',
  PAYMENT_PENDING = 'PAYMENT_PENDING',
  SUSPENDED = 'SUSPENDED',
  CANCELED = 'CANCELED',
  EXPIRED = 'EXPIRED',
}

export const subscriptionStatusEnum = pgEnum('subscription_status', [
  SubscriptionStatus.TRIAL,
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.PAYMENT_PENDING,
  SubscriptionStatus.SUSPENDED,
  SubscriptionStatus.CANCELED,
  SubscriptionStatus.EXPIRED,
]);

export enum Plan {
  BASIC = 'BASIC',
  STANDARD = 'STANDARD',
}

export const planEnum = pgEnum('subscription_plan', [Plan.BASIC, Plan.STANDARD]);

/** One per organization, created with the trial. */
export const subscriptions = pgTable('subscriptions', {
  id: uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  organizationId: uuid('organization_id')
    .notNull()
    .unique()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  status: subscriptionStatusEnum('status')
    .notNull()
    .default(SubscriptionStatus.TRIAL),
  plan: planEnum('plan').notNull().default(Plan.BASIC),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Subscription = typeof subscriptions.$inferSelect;
