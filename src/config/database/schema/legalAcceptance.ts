import { sql } from 'drizzle-orm';
import {
  check,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { students } from './student';
import { users } from './user';

export enum LegalDocument {
  TERMS = 'TERMS',
  PRIVACY_POLICY = 'PRIVACY_POLICY',
}

export const legalDocumentEnum = pgEnum('legal_document', [
  LegalDocument.TERMS,
  LegalDocument.PRIVACY_POLICY,
]);

/**
 * Which version of each legal document a person accepted, and when. The person
 * is an owner or a student, never both. Earlier versions are kept.
 */
export const legalAcceptances = pgTable(
  'legal_acceptances',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id').references(() => users.id, {
      onDelete: 'cascade',
    }),
    studentId: uuid('student_id').references(() => students.id, {
      onDelete: 'cascade',
    }),
    document: legalDocumentEnum('document').notNull(),
    version: varchar('version', { length: 32 }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    check(
      'legal_acceptances_one_person',
      sql`num_nonnulls(${t.userId}, ${t.studentId}) = 1`,
    ),
    uniqueIndex('legal_acceptances_user_version_idx')
      .on(t.userId, t.document, t.version)
      .where(sql`${t.userId} IS NOT NULL`),
    uniqueIndex('legal_acceptances_student_version_idx')
      .on(t.studentId, t.document, t.version)
      .where(sql`${t.studentId} IS NOT NULL`),
  ],
);
