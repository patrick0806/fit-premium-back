import { and, eq } from 'drizzle-orm';
import {
  StudentLinkPurpose,
  StudentStatus,
  students,
  type Student,
  type Subscription,
} from '@config/database/schema';
import type { LegalVersion } from '@shared/legal/documents';
import { insertAcceptances } from './legalAcceptances.repository';
import { consumeLink, removeLinks } from './studentLinks.repository';
import { closeSuspension } from './studentSuspensionRows';
import type { LockedSubscription } from './subscriptions.repository';

export interface NewStudent {
  name: string;
  email: string;
  phoneNumber?: string;
}

/** Which unique value of the organization another student already has. */
export type ContactTaken = 'email' | 'phone';

/** What can be read and written while the seats of an organization are locked. */
export interface LockedSeats {
  subscription: Subscription;
  activeStudents: number;
  studentLimit: number;
  findStudent(studentId: string): Promise<Student | null>;
  insertPending(student: NewStudent): Promise<Student | ContactTaken>;
  /** With a password when the student activates the account. */
  activate(studentId: string, password?: string): Promise<Student>;
  /** `false` when the link no longer exists. */
  consumeLink(token: string): Promise<boolean>;
  removeInvites(studentId: string): Promise<void>;
  acceptLegal(
    studentId: string,
    documents: LegalVersion[],
    acceptedAt: Date,
  ): Promise<void>;
}

export const oneOf = (organizationId: string, studentId: string) =>
  and(eq(students.organizationId, organizationId), eq(students.id, studentId));

/** The operations of `withSeatLock`, in the transaction that holds the lock. */
export const lockedSeats = (
  { tx, subscription, activeStudents, studentLimit }: LockedSubscription,
  organizationId: string,
): LockedSeats => ({
  subscription,
  activeStudents,
  studentLimit,
  findStudent: async (studentId) => {
    const [student] = await tx
      .select()
      .from(students)
      .where(oneOf(organizationId, studentId));
    return student ?? null;
  },
  insertPending: async (student) => {
    const [saved] = await tx
      .insert(students)
      .values({ ...student, organizationId })
      .onConflictDoNothing()
      .returning();
    if (saved) {
      return saved;
    }
    const [sameEmail] = await tx
      .select({ id: students.id })
      .from(students)
      .where(
        and(
          eq(students.organizationId, organizationId),
          eq(students.email, student.email),
        ),
      );
    return sameEmail ? 'email' : 'phone';
  },
  consumeLink: (token) => consumeLink(tx, token),
  acceptLegal: (studentId, documents, acceptedAt) =>
    insertAcceptances(tx, { studentId }, documents, acceptedAt),
  removeInvites: (studentId) =>
    removeLinks(tx, studentId, [
      StudentLinkPurpose.INVITE_EMAIL,
      StudentLinkPurpose.INVITE_WHATSAPP,
    ]),
  activate: async (studentId, password) => {
    const now = new Date();
    const [saved] = await tx
      .update(students)
      .set({
        status: StudentStatus.ACTIVE,
        updatedAt: now,
        ...(password && { password, activatedAt: now }),
      })
      .where(oneOf(organizationId, studentId))
      .returning();
    await closeSuspension(tx, organizationId, studentId);
    return saved;
  },
});
