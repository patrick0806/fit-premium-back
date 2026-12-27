import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNotNull, min } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  legalAcceptances,
  MeasurementAuthor,
  organizations,
  studentAnamneses,
  studentMeasurements,
  students,
  trainingSessions,
} from '@config/database/schema';

export enum NotificationType {
  ACCESS_CREATED = 'ACCESS_CREATED',
  ANAMNESIS_ANSWERED = 'ANAMNESIS_ANSWERED',
  WORKOUT_FEEDBACK = 'WORKOUT_FEEDBACK',
  MEASUREMENT_RECORDED = 'MEASUREMENT_RECORDED',
}

/** Says that something happened, never what was answered or measured. */
export interface NotificationRow {
  type: NotificationType;
  studentId: string;
  studentName: string;
  sessionId: string | null;
  at: Date;
}

/**
 * Read from what the student already wrote, so nothing is stored twice and an
 * erased record takes its notice with it. Only the organization received.
 */
@Injectable()
export class NotificationsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async latest(
    organizationId: string,
    limit: number,
  ): Promise<NotificationRow[]> {
    const who = { studentId: students.id, studentName: students.name };
    const mine = eq(students.organizationId, organizationId);
    // The first acceptance of the legal texts is when the access was created.
    const createdAt = min(legalAcceptances.acceptedAt);
    const [access, anamneses, feedback, measurements] = await Promise.all([
      this.db
        .select({ ...who, at: createdAt })
        .from(legalAcceptances)
        .innerJoin(students, eq(students.id, legalAcceptances.studentId))
        .where(mine)
        .groupBy(students.id)
        .orderBy(desc(createdAt))
        .limit(limit),
      this.db
        .select({ ...who, at: studentAnamneses.answeredAt })
        .from(studentAnamneses)
        .innerJoin(students, eq(students.id, studentAnamneses.studentId))
        .where(and(mine, isNotNull(studentAnamneses.answeredAt)))
        .orderBy(desc(studentAnamneses.answeredAt))
        .limit(limit),
      this.db
        .select({
          ...who,
          sessionId: trainingSessions.id,
          at: trainingSessions.feedbackAt,
        })
        .from(trainingSessions)
        .innerJoin(students, eq(students.id, trainingSessions.studentId))
        .where(and(mine, isNotNull(trainingSessions.feedbackAt)))
        .orderBy(desc(trainingSessions.feedbackAt))
        .limit(limit),
      this.db
        .select({ ...who, at: studentMeasurements.createdAt })
        .from(studentMeasurements)
        .innerJoin(students, eq(students.id, studentMeasurements.studentId))
        .where(
          and(mine, eq(studentMeasurements.author, MeasurementAuthor.STUDENT)),
        )
        .orderBy(desc(studentMeasurements.createdAt))
        .limit(limit),
    ]);
    const typed = (
      type: NotificationType,
      rows: {
        studentId: string;
        studentName: string;
        sessionId?: string;
        at: Date | null;
      }[],
    ) =>
      rows.map((row) => ({
        ...row,
        type,
        sessionId: row.sessionId ?? null,
        at: row.at!,
      }));
    return [
      ...typed(NotificationType.ACCESS_CREATED, access),
      ...typed(NotificationType.ANAMNESIS_ANSWERED, anamneses),
      ...typed(NotificationType.WORKOUT_FEEDBACK, feedback),
      ...typed(NotificationType.MEASUREMENT_RECORDED, measurements),
    ]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, limit);
  }

  async seenAt(organizationId: string): Promise<Date | null> {
    const [row] = await this.db
      .select({ seenAt: organizations.notificationsSeenAt })
      .from(organizations)
      .where(eq(organizations.id, organizationId));
    return row?.seenAt ?? null;
  }

  async markSeen(organizationId: string, at: Date): Promise<void> {
    await this.db
      .update(organizations)
      .set({ notificationsSeenAt: at })
      .where(eq(organizations.id, organizationId));
  }
}
