import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { students } from './student';

export enum StudentLinkPurpose {
  INVITE_EMAIL = 'INVITE_EMAIL',
  INVITE_WHATSAPP = 'INVITE_WHATSAPP',
  PASSWORD_RESET = 'PASSWORD_RESET',
  ANAMNESIS_INVITE = 'ANAMNESIS_INVITE',
}

export const studentLinkPurposeEnum = pgEnum('student_link_purpose', [
  StudentLinkPurpose.INVITE_EMAIL,
  StudentLinkPurpose.INVITE_WHATSAPP,
  StudentLinkPurpose.PASSWORD_RESET,
  StudentLinkPurpose.ANAMNESIS_INVITE,
]);

/**
 * Single-use links of students, one per purpose. Only the SHA-256 of the token
 * is stored. Expired rows stay: they are what "expired invite" is read from.
 */
export const studentLinks = pgTable(
  'student_links',
  {
    id: text('id').primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    purpose: studentLinkPurposeEnum('purpose').notNull(),
    /** The link works only while this is still the email of the student. */
    email: varchar('email', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('student_links_student_purpose_idx').on(t.studentId, t.purpose),
  ],
);

export type StudentLink = typeof studentLinks.$inferSelect;
