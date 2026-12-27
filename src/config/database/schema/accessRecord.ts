import { sql } from 'drizzle-orm';
import {
  check,
  index,
  inet,
  integer,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export type AccessAccountType = 'user' | 'student';

/**
 * When and from where accounts used the service, kept for six months because
 * the law requires it (Marco Civil, art. 15). Never read by the API, only by
 * `access-records:export`, which records who read it.
 *
 * No foreign key on purpose: a record outlives the account until its own term
 * ends. No name, contact or organization either: the law does not ask for them.
 */
export const accessRecords = pgTable(
  'access_records',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    occurredAt: timestamp('occurred_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    ip: inet('ip').notNull(),
    /** Tells apart the people behind one address of a mobile network. */
    sourcePort: integer('source_port'),
    /** `user` is an owner or an administrator. */
    accountType: varchar('account_type', { length: 8 })
      .$type<AccessAccountType>()
      .notNull(),
    accountId: uuid('account_id').notNull(),
  },
  (t) => [
    check('access_records_port', sql`${t.sourcePort} BETWEEN 1 AND 65535`),
    index('access_records_occurred_idx').on(t.occurredAt),
    index('access_records_account_idx').on(t.accountId, t.occurredAt),
    index('access_records_ip_idx').on(t.ip, t.occurredAt),
  ],
);
