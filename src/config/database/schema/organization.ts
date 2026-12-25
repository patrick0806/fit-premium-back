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
   * Identifies the organization in the student area address. Not a secret, and
   * independent of the page slug. The volatile default gives every row its own.
   */
  studentAccessCode: varchar('student_access_code', { length: 12 })
    .notNull()
    .unique()
    .default(sql`substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)`),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Organization = typeof organizations.$inferSelect;
