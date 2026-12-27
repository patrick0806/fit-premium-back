import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

/*
 * Second factor of the platform administrators, stored for
 * `@nestjs/authentication`. As in the other tables of the library, the user id
 * is text without a foreign key. Secrets arrive encrypted.
 */
export const authMfaTotp = pgTable('auth_mfa_totp', {
  userId: text('user_id').primaryKey(),
  secret: text('secret').notNull(),
  confirmed: boolean('confirmed').notNull(),
  pendingSecret: text('pending_secret'),
  lastUsedStep: bigint('last_used_step', { mode: 'number' }),
});

export const authMfaRecoveryCodes = pgTable(
  'auth_mfa_recovery_codes',
  {
    userId: text('user_id').notNull(),
    hash: text('hash').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.hash] })],
);

export const authMfaFailures = pgTable(
  'auth_mfa_failures',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text('user_id').notNull(),
    /** Epoch milliseconds of the clock of the library. */
    at: bigint('at', { mode: 'number' }).notNull(),
  },
  (t) => [index('auth_mfa_failures_user_idx').on(t.userId, t.at)],
);

export type AuditAction =
  | 'admin.sign_in'
  | 'admin.sign_in_refused'
  | 'admin.mfa_enrolled'
  | 'admin.recovery_code_used'
  | 'admin.created'
  | 'admin.disabled'
  | 'admin.reset'
  | 'organization.viewed'
  | 'organization.plan_changed'
  | 'organization.slug_changed'
  | 'plans.changed'
  | 'catalog.exercise_created'
  | 'catalog.exercise_updated'
  | 'catalog.exercise_removed'
  | 'catalog.imported'
  | 'access_records.read';

/**
 * What administrators and the operator did. Only inserted and read. No foreign
 * key: it outlives the organization and the account it names, and keeps no
 * name, contact or data of students.
 */
export const platformAuditEvents = pgTable(
  'platform_audit_events',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    /** `null` when the origin is the operator. */
    actorUserId: uuid('actor_user_id'),
    actorOrigin: varchar('actor_origin', { length: 8 })
      .$type<'admin' | 'operator'>()
      .notNull(),
    action: varchar('action', { length: 40 }).$type<AuditAction>().notNull(),
    organizationId: uuid('organization_id'),
    /** The administrator an operator command is about. */
    targetUserId: uuid('target_user_id'),
    before: jsonb('before').$type<Record<string, unknown>>(),
    after: jsonb('after').$type<Record<string, unknown>>(),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('platform_audit_organization_idx').on(t.organizationId, t.createdAt),
    index('platform_audit_action_idx').on(t.action, t.createdAt),
  ],
);
