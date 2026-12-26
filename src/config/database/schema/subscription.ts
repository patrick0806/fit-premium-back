import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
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
  /** Negotiated: its limit is in the subscription, not in the catalog. */
  BUSINESS = 'BUSINESS',
}

export const planEnum = pgEnum('subscription_plan', [
  Plan.BASIC,
  Plan.STANDARD,
  Plan.BUSINESS,
]);

/** The plans with a limit and a price of their own, set by the platform. */
export const CATALOG_PLANS = [Plan.BASIC, Plan.STANDARD] as const;
export type CatalogPlan = (typeof CATALOG_PLANS)[number];

export const MAX_STUDENT_LIMIT = 10_000;

/**
 * The rows are created by a migration. The casts to text in the checks let the
 * migration that adds `BUSINESS` run in one transaction.
 */
export const plans = pgTable(
  'plans',
  {
    code: planEnum('code').primaryKey(),
    studentLimit: integer('student_limit').notNull(),
    /** Indicative monthly price, in cents. Charges nothing. */
    priceCents: integer('price_cents').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    check('plans_catalog_only', sql`${t.code}::text <> 'BUSINESS'`),
    check('plans_student_limit_range', sql`${t.studentLimit} BETWEEN 1 AND 10000`),
    check('plans_price_positive', sql`${t.priceCents} >= 0`),
  ],
);

/** One per organization, created with the trial. */
export const subscriptions = pgTable(
  'subscriptions',
  {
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
    /** Negotiated seats and price: only in `BUSINESS`. */
    customStudentLimit: integer('custom_student_limit'),
    customPriceCents: integer('custom_price_cents'),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    check(
      'subscriptions_business_limit',
      sql`(${t.plan}::text = 'BUSINESS') = (${t.customStudentLimit} IS NOT NULL)`,
    ),
    check(
      'subscriptions_business_price',
      sql`${t.customPriceCents} IS NULL OR ${t.plan}::text = 'BUSINESS'`,
    ),
    check(
      'subscriptions_custom_range',
      sql`(${t.customStudentLimit} IS NULL OR ${t.customStudentLimit} BETWEEN 1 AND 10000) AND (${t.customPriceCents} IS NULL OR ${t.customPriceCents} >= 0)`,
    ),
  ],
);

export type Subscription = typeof subscriptions.$inferSelect;
