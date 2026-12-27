import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { organizations } from './organization';

export enum StudentStatus {
  /** Invited, without access yet. Takes no seat. */
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  /** Has a password to answer the anamnesis, but no training and no seat. */
  ANAMNESIS_ONLY = 'ANAMNESIS_ONLY',
}

export const studentStatusEnum = pgEnum('student_status', [
  StudentStatus.PENDING,
  StudentStatus.ACTIVE,
  StudentStatus.SUSPENDED,
  StudentStatus.ANAMNESIS_ONLY,
]);

/**
 * A student of one organization, not a row of `users`. A student only becomes
 * `ACTIVE` through `StudentsRepository.withSeatLock`, which holds the plan limit.
 */
export const students = pgTable(
  'students',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    /** Normalized like the owner's. Unique inside the organization only. */
    email: varchar('email', { length: 255 }).notNull(),
    phoneNumber: varchar('phone_number', { length: 20 }),
    status: studentStatusEnum('status')
      .notNull()
      .default(StudentStatus.PENDING),
    /** `null` until the student activates the account with an invite. */
    password: varchar('password', { length: 255 }),
    /** Private note of the personal. Never returned to the student. */
    notes: text('notes'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex('students_organization_email_idx').on(
      t.organizationId,
      t.email,
    ),
    uniqueIndex('students_organization_phone_idx').on(
      t.organizationId,
      t.phoneNumber,
    ),
    index('students_organization_status_idx').on(t.organizationId, t.status),
  ],
);

/**
 * When each suspension started and ended, for the monthly frequency. Written
 * only with the change of status, in the same transaction.
 */
export const studentSuspensions = pgTable(
  'student_suspensions',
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
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    /** `null` while the suspension lasts. */
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (t) => [
    index('student_suspensions_student_idx').on(t.studentId),
    index('student_suspensions_organization_idx').on(t.organizationId),
    uniqueIndex('student_suspensions_open_idx')
      .on(t.studentId)
      .where(sql`${t.endedAt} IS NULL`),
    check('student_suspensions_order', sql`${t.endedAt} >= ${t.startedAt}`),
  ],
);

export type Student = typeof students.$inferSelect;
