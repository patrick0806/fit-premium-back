import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  count,
  desc,
  eq,
  or,
  sql,
  TransactionRollbackError,
  type AnyColumn,
} from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  authRefreshTokenFamilies,
  StudentLinkPurpose,
  StudentStatus,
  students,
  type Student,
  type Subscription,
} from '@config/database/schema';
import { studentSubject } from '@shared/students/subject';
import { isEmailLogin } from '@shared/validation/login.schema';
import { toSearchName } from '@shared/utils/searchName';
import { violatedConstraint } from '@shared/utils/isUniqueViolation.util';
import { consumeLink, removeLinks } from './studentLinks.repository';
import { SubscriptionsRepository } from './subscriptions.repository';

export interface NewStudent {
  name: string;
  email: string;
  phoneNumber?: string;
}

/** Which unique value of the organization another student already has. */
export type ContactTaken = 'email' | 'phone';

export interface StudentChanges {
  name?: string;
  email?: string;
  phoneNumber?: string | null;
  notes?: string | null;
}

export interface StudentListQuery {
  search?: string;
  status?: StudentStatus;
  sort: 'name' | 'recent';
  page: number;
  pageSize: number;
}

/** What can be read and written while the seats of an organization are locked. */
export interface LockedSeats {
  subscription: Subscription;
  activeStudents: number;
  findStudent(studentId: string): Promise<Student | null>;
  insertPending(student: NewStudent): Promise<Student | ContactTaken>;
  /** With a password when the student activates the account. */
  activate(studentId: string, password?: string): Promise<Student>;
  /** `false` when the link no longer exists. */
  consumeLink(token: string): Promise<boolean>;
  removeInvites(studentId: string): Promise<void>;
}

const oneOf = (organizationId: string, studentId: string) =>
  and(eq(students.organizationId, organizationId), eq(students.id, studentId));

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
        const { tx, subscription, activeStudents } = locked;
        return work({
          subscription,
          activeStudents,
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
            return saved;
          },
        });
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

  /** Frees a seat, so it needs no lock. `null` when the student was not active. */
  async suspendActive(
    organizationId: string,
    studentId: string,
  ): Promise<Student | null> {
    const [student] = await this.db
      .update(students)
      .set({ status: StudentStatus.SUSPENDED, updatedAt: new Date() })
      .where(
        and(
          oneOf(organizationId, studentId),
          eq(students.status, StudentStatus.ACTIVE),
        ),
      )
      .returning();
    return student ?? null;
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
    const totals = { PENDING: 0, ACTIVE: 0, SUSPENDED: 0 };
    for (const row of rows) {
      totals[row.status] = row.total;
    }
    return totals;
  }

  /**
   * With `onlyPending`, changes nothing unless the student is still pending.
   * `removeLinks` go in the same transaction. `null` when nothing matched.
   */
  async update(
    organizationId: string,
    studentId: string,
    changes: StudentChanges,
    { onlyPending = false, removePurposes = [] as StudentLinkPurpose[] } = {},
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

  /** Ends every session the student has, on any device. */
  async revokeSessions(studentId: string): Promise<void> {
    await this.db
      .update(authRefreshTokenFamilies)
      .set({ revoked: true })
      .where(eq(authRefreshTokenFamilies.userId, studentSubject(studentId)));
  }

  /**
   * Removes everything of the student: the row, its links by cascade and its
   * sessions, which have no foreign key. `false` when there was no such student.
   */
  delete(organizationId: string, studentId: string): Promise<boolean> {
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
      return true;
    });
  }
}

const ACCENTED = 'áàâãäéèêëíìîïóòôõöúùûüçñ';
const PLAIN = 'aaaaaeeeeiiiiooooouuuucn';

/** Lower case and without the accents of Portuguese, on both sides. */
const foldedColumn = (column: AnyColumn) =>
  sql`translate(lower(${column}), ${ACCENTED}, ${PLAIN})`;

/** `%` and `_` typed by the person are read as themselves. */
function matching(search: string) {
  const pattern = `%${toSearchName(search).replace(/[\\%_]/g, '\\$&')}%`;
  return or(
    sql`${foldedColumn(students.name)} LIKE ${pattern}`,
    sql`${foldedColumn(students.email)} LIKE ${pattern}`,
  );
}
