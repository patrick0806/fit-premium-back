import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  StudentStatus,
  students,
  type Student,
  type Subscription,
} from '@config/database/schema';
import { SubscriptionsRepository } from './subscriptions.repository';

export interface NewStudent {
  name: string;
  email: string;
  phoneNumber?: string;
}

/** What can be read and written while the seats of an organization are locked. */
export interface LockedSeats {
  subscription: Subscription;
  activeStudents: number;
  findStudent(studentId: string): Promise<Student | null>;
  /** `null` when the organization already has the email. */
  insertPending(student: NewStudent): Promise<Student | null>;
  activate(studentId: string): Promise<Student>;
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
            return saved ?? null;
          },
          activate: async (studentId) => {
            const [saved] = await tx
              .update(students)
              .set({ status: StudentStatus.ACTIVE, updatedAt: new Date() })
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
}
