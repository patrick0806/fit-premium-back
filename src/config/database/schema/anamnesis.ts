import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { organizations } from './organization';
import { students } from './student';

/**
 * One row per request. Without answers it is waiting; only one may be waiting.
 * The answers are health data: never logged.
 */
export const studentAnamneses = pgTable(
  'student_anamneses',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    /** Of the questionnaire, which says how to read the answers. */
    version: varchar('version', { length: 32 }).notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    answers: jsonb('answers').$type<Record<string, unknown>>(),
  },
  (t) => [
    index('student_anamneses_student_idx').on(t.studentId),
    index('student_anamneses_organization_idx').on(t.organizationId),
    uniqueIndex('student_anamneses_waiting_idx')
      .on(t.studentId)
      .where(sql`${t.answeredAt} IS NULL`),
  ],
);
