import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

/** The tenant: owns the subscription and every private record of the business. */
export const organizations = pgTable('organizations', {
  id: uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: varchar('name', { length: 120 }).notNull(),
  /** 14 characters without punctuation. Letters are valid since July 2026. */
  cnpj: varchar('cnpj', { length: 14 }),
  /**
   * The one public address of the organization: its page and the area of its
   * students. Generated at sign-up, changed only by the operator.
   */
  slug: varchar('slug', { length: 50 }).notNull().unique(),
  /** Set when the address changed and the students have to get it again. */
  studentAddressChangedAt: timestamp('student_address_changed_at', {
    withTimezone: true,
  }),
  /** No longer read. Removed by a later migration, after the release. */
  studentAccessCode: varchar('student_access_code', { length: 12 })
    .notNull()
    .unique()
    .default(sql`substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)`),
  /** When the personal last read what the students did. */
  notificationsSeenAt: timestamp('notifications_seen_at', {
    withTimezone: true,
  }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Organization = typeof organizations.$inferSelect;
