import { sql } from 'drizzle-orm';
import {
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export enum DataDeletionKind {
  ORGANIZATION = 'ORGANIZATION',
  STUDENT = 'STUDENT',
}

export const dataDeletionKindEnum = pgEnum('data_deletion_kind', [
  DataDeletionKind.ORGANIZATION,
  DataDeletionKind.STUDENT,
]);

/**
 * Deletions asked by the person through the product. Codes and dates only, and
 * no foreign key: the record outlives what was erased, to finish what failed
 * and to redo it after a backup is restored.
 */
export const dataDeletionRequests = pgTable(
  'data_deletion_requests',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    kind: dataDeletionKindEnum('kind').notNull(),
    organizationId: uuid('organization_id').notNull(),
    studentId: uuid('student_id'),
    requestedAt: timestamp('requested_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    databaseDeletedAt: timestamp('database_deleted_at', { withTimezone: true }),
    filesDeletedAt: timestamp('files_deleted_at', { withTimezone: true }),
  },
  (t) => [
    /** One open request for each organization. */
    uniqueIndex('data_deletion_requests_open_idx')
      .on(t.organizationId)
      .where(
        sql`${t.kind} = 'ORGANIZATION' AND ${t.canceledAt} IS NULL AND ${t.databaseDeletedAt} IS NULL`,
      ),
  ],
);
