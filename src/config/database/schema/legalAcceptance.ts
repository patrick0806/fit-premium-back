import { sql } from 'drizzle-orm';
import {
  index,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './user';

export enum LegalDocument {
  TERMS = 'TERMS',
  PRIVACY_POLICY = 'PRIVACY_POLICY',
}

export const legalDocumentEnum = pgEnum('legal_document', [
  LegalDocument.TERMS,
  LegalDocument.PRIVACY_POLICY,
]);

/** Which version of each legal document a person accepted, and when. */
export const legalAcceptances = pgTable(
  'legal_acceptances',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    document: legalDocumentEnum('document').notNull(),
    version: varchar('version', { length: 32 }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('legal_acceptances_user_idx').on(t.userId)],
);
