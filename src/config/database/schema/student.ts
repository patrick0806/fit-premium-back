import { sql } from 'drizzle-orm';
import {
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
}

export const studentStatusEnum = pgEnum('student_status', [
  StudentStatus.PENDING,
  StudentStatus.ACTIVE,
  StudentStatus.SUSPENDED,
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

export type Student = typeof students.$inferSelect;
