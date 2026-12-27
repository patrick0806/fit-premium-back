import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  count,
  desc,
  eq,
  or,
  TransactionRollbackError,
} from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  authRefreshTokenFamilies,
  StudentLinkPurpose,
  StudentStatus,
  students,
  type Student,
  dataDeletionRequests,
  DataDeletionKind,
} from '@config/database/schema';
import { studentSubject } from '@shared/students/subject';
import { isEmailLogin } from '@shared/validation/login.schema';
import { violatedConstraint } from '@shared/utils/isUniqueViolation.util';
import { revokeSessionsOf } from './revokeSessions';
import { consumeLink, removeLinks } from './studentLinks.repository';
import {
  lockedSeats,
  oneOf,
  type ContactTaken,
  type LockedSeats,
} from './studentSeats';
import { openSuspension } from './studentSuspensionRows';
import { SubscriptionsRepository } from './subscriptions.repository';
import { containsText, foldedColumn } from './textSearch';

export interface StudentChanges {
  name?: string;
  email?: string;
  phoneNumber?: string | null;
  notes?: string | null;
  /** Already hashed. */
  password?: string;
}

export interface StudentListQuery {
  search?: string;
  status?: StudentStatus;
  sort: 'name' | 'recent';
  page: number;
  pageSize: number;
}

export type { ContactTaken, LockedSeats, NewStudent } from './studentSeats';

/** Every query is restricted to the organization received. */
@Injectable()
export class StudentsRepository {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly subscriptionsRepository: SubscriptionsRepository,
  ) {}

  /** The only way a student is created or becomes `ACTIVE`. */
  withSeatLock<T>(
    organizationId: string,
    work: (seats: LockedSeats) => Promise<T>,
  ): Promise<T> {
    return this.subscriptionsRepository.withSubscriptionLock(
      organizationId,
      (locked) => {
        if (!locked) {
          throw new NotFoundException('Organization not found');
        }
        return work(lockedSeats(locked, organizationId));
      },
    );
  }

  async findById(
    organizationId: string,
    studentId: string,
  ): Promise<Student | null> {
    const [student] = await this.db
      .select()
      .from(students)
      .where(oneOf(organizationId, studentId));
    return student ?? null;
  }

  /**
   * By the id of a verified token only: it is what tells the organization.
   */
  async findForSession(studentId: string): Promise<Student | null> {
    const [student] = await this.db
      .select()
      .from(students)
      .where(eq(students.id, studentId));
    return student ?? null;
  }

  /** `login` normalized: an email, or the digits of a phone. */
  async findByLogin(
    organizationId: string,
    login: string,
  ): Promise<Student | null> {
    const [student] = await this.db
      .select()
      .from(students)
      .where(
        and(
          eq(students.organizationId, organizationId),
          isEmailLogin(login)
            ? eq(students.email, login)
            : eq(students.phoneNumber, login),
        ),
      );
    return student ?? null;
  }

  async updatePassword(
    organizationId: string,
    studentId: string,
    password: string,
  ): Promise<void> {
    await this.db
      .update(students)
      .set({ password, updatedAt: new Date() })
      .where(oneOf(organizationId, studentId));
  }

  /**
   * Spends the reset link, changes the password and ends the sessions, all or
   * nothing. `false` when the link was already used.
   */
  resetPassword(
    organizationId: string,
    studentId: string,
    token: string,
    password: string,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      if (!(await consumeLink(tx, token))) {
        return false;
      }
      await tx
        .update(students)
        .set({ password, updatedAt: new Date() })
        .where(oneOf(organizationId, studentId));
      await revokeSessionsOf(tx, studentSubject(studentId));
      return true;
    });
  }

  /**
   * Frees a seat, so it needs no seat lock. Opens the suspension period only for
   * who was active; `null` when the student was not. The sessions end with it.
   */
  suspendActive(
    organizationId: string,
    studentId: string,
  ): Promise<Student | null> {
    return this.db.transaction(async (tx) => {
      const [student] = await tx
        .update(students)
        .set({ status: StudentStatus.SUSPENDED, updatedAt: new Date() })
        .where(
          and(
            oneOf(organizationId, studentId),
            eq(students.status, StudentStatus.ACTIVE),
          ),
        )
        .returning();
      if (!student) {
        return null;
      }
      await openSuspension(tx, organizationId, student.id);
      await revokeSessionsOf(tx, studentSubject(student.id));
      return student;
    });
  }

  /** One page of the organization, with the total of the filtered rows. */
  async list(organizationId: string, query: StudentListQuery) {
    const where = and(
      eq(students.organizationId, organizationId),
      query.status && eq(students.status, query.status),
      query.search ? matching(query.search) : undefined,
    );
    const order =
      query.sort === 'recent'
        ? [desc(students.createdAt), asc(students.id)]
        : [asc(foldedColumn(students.name)), asc(students.id)];
    const [rows, total] = await Promise.all([
      this.db
        .select()
        .from(students)
        .where(where)
        .orderBy(...order)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.$count(students, where),
    ]);
    return { rows, total };
  }

  /** Of the whole organization, whatever the list is filtering. */
  async totalsByStatus(
    organizationId: string,
  ): Promise<Record<StudentStatus, number>> {
    const rows = await this.db
      .select({ status: students.status, total: count() })
      .from(students)
      .where(eq(students.organizationId, organizationId))
      .groupBy(students.status);
    const totals = {
      PENDING: 0,
      ACTIVE: 0,
      SUSPENDED: 0,
      ANAMNESIS_ONLY: 0,
    };
    for (const row of rows) {
      totals[row.status] = row.total;
    }
    return totals;
  }

  /**
   * With `onlyPending`, changes nothing unless the student is still pending.
   * `removeLinks` and, with `endSessions`, the end of the sessions go in the
   * same transaction. `null` when nothing matched.
   */
  async update(
    organizationId: string,
    studentId: string,
    changes: StudentChanges,
    {
      onlyPending = false,
      removePurposes = [] as StudentLinkPurpose[],
      endSessions = false,
    } = {},
  ): Promise<Student | ContactTaken | null> {
    try {
      return await this.db.transaction(async (tx) => {
        const [current] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              oneOf(organizationId, studentId),
              onlyPending
                ? eq(students.status, StudentStatus.PENDING)
                : undefined,
            ),
          );
        if (!current) {
          return null;
        }
        // Links before the student, in the order the activation locks them.
        if (removePurposes.length) {
          await removeLinks(tx, studentId, removePurposes);
        }
        const [saved] = await tx
          .update(students)
          .set({ ...changes, updatedAt: new Date() })
          .where(
            and(
              oneOf(organizationId, studentId),
              onlyPending
                ? eq(students.status, StudentStatus.PENDING)
                : undefined,
            ),
          )
          .returning();
        if (!saved) {
          // Activated in between: the removed links go back.
          tx.rollback();
        }
        if (endSessions) {
          await revokeSessionsOf(tx, studentSubject(studentId));
        }
        return saved;
      });
    } catch (error) {
      if (error instanceof TransactionRollbackError) {
        return null;
      }
      const constraint = violatedConstraint(error);
      if (constraint === 'students_organization_email_idx') {
        return 'email';
      }
      if (constraint === 'students_organization_phone_idx') {
        return 'phone';
      }
      throw error;
    }
  }

  /**
   * Removes everything of the student: the row, its links by cascade and its
   * sessions, which have no foreign key. `false` when there was no such student.
   */
  delete(
    organizationId: string,
    studentId: string,
    { askedByStudent = false } = {},
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const removed = await tx
        .delete(students)
        .where(oneOf(organizationId, studentId))
        .returning({ id: students.id });
      if (!removed.length) {
        return false;
      }
      await tx
        .delete(authRefreshTokenFamilies)
        .where(eq(authRefreshTokenFamilies.userId, studentSubject(studentId)));
      if (askedByStudent) {
        const now = new Date();
        await tx.insert(dataDeletionRequests).values({
          kind: DataDeletionKind.STUDENT,
          organizationId,
          studentId,
          requestedAt: now,
          scheduledFor: now,
          databaseDeletedAt: now,
          // A student has no files of their own.
          filesDeletedAt: now,
        });
      }
      return true;
    });
  }
}

const matching = (search: string) =>
  or(containsText(students.name, search), containsText(students.email, search));
