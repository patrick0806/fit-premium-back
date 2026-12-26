import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

/*
 * Tables used by the stores of `@nestjs/authentication`. Token ids are
 * SHA-256 hashes: the plain tokens exist only in cookies and emails. Ids and
 * user ids are text, with no foreign key to `users`: the library owns their
 * format and its store contract checks them with ids that are not UUIDs.
 * Expired rows are dropped when new tokens are saved. The organization
 * deletion deletes these rows too: a new table of this kind must be added to
 * `OrganizationDeletionRepository`.
 */
export const authRefreshTokenFamilies = pgTable('auth_refresh_token_families', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  familyExpiresAt: timestamp('family_expires_at', { withTimezone: true }).notNull(),
  revoked: boolean('revoked').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (t) => [
  index('auth_refresh_token_families_user_idx').on(t.userId),
  // Every saved token drops the families that expired.
  index('auth_refresh_token_families_expires_idx').on(t.familyExpiresAt),
]);

export const authRefreshTokens = pgTable('auth_refresh_tokens', {
  id: text('id').primaryKey(),
  familyId: text('family_id')
    .notNull()
    .references(() => authRefreshTokenFamilies.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  claims: jsonb('claims'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (t) => [index('auth_refresh_tokens_family_idx').on(t.familyId)]);

export const authEmailTokens = pgTable('auth_email_tokens', {
  id: text('id').primaryKey(),
  purpose: varchar('purpose', { length: 32 }).notNull(),
  userId: text('user_id').notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  fingerprint: text('fingerprint'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (t) => [index('auth_email_tokens_expires_idx').on(t.expiresAt)]);
