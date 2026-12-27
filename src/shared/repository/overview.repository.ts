import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, gte, max, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  students,
  studentSuspensions,
  studentTrainingFrequencies,
  trainingPlans,
  trainingSessions,
  TrainingSessionStatus,
} from '@config/database/schema';

export type OverviewData = Awaited<ReturnType<OverviewRepository['read']>>;

/** Every query is restricted to the organization. */
@Injectable()
export class OverviewRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** One snapshot of the organization; `since` bounds the completed sessions. */
  read(organizationId: string, since: string, recentLimit: number) {
    return this.db.transaction(
      async (tx) => ({
        students: await tx
          .select({
            id: students.id,
            name: students.name,
            phoneNumber: students.phoneNumber,
            status: students.status,
            activatedAt: students.activatedAt,
            planName: trainingPlans.name,
          })
          .from(students)
          .leftJoin(
            trainingPlans,
            and(
              eq(trainingPlans.studentId, students.id),
              eq(trainingPlans.organizationId, organizationId),
            ),
          )
          .where(eq(students.organizationId, organizationId))
          .orderBy(asc(students.name)),
        changes: await tx
          .select({
            studentId: studentTrainingFrequencies.studentId,
            weeklyFrequency: studentTrainingFrequencies.weeklyFrequency,
            effectiveFrom: studentTrainingFrequencies.effectiveFrom,
          })
          .from(studentTrainingFrequencies)
          .where(eq(studentTrainingFrequencies.organizationId, organizationId)),
        suspensions: await tx
          .select({
            studentId: studentSuspensions.studentId,
            startedAt: studentSuspensions.startedAt,
            endedAt: studentSuspensions.endedAt,
          })
          .from(studentSuspensions)
          .where(eq(studentSuspensions.organizationId, organizationId)),
        completed: await tx
          .select({
            studentId: trainingSessions.studentId,
            day: trainingSessions.day,
          })
          .from(trainingSessions)
          .where(
            and(
              eq(trainingSessions.organizationId, organizationId),
              eq(trainingSessions.status, TrainingSessionStatus.COMPLETED),
              gte(trainingSessions.day, since),
            ),
          ),
        /** Of all time: the last session may be older than `since`. */
        lastCompleted: await tx
          .select({
            studentId: trainingSessions.studentId,
            day: max(trainingSessions.day),
          })
          .from(trainingSessions)
          .where(
            and(
              eq(trainingSessions.organizationId, organizationId),
              eq(trainingSessions.status, TrainingSessionStatus.COMPLETED),
            ),
          )
          .groupBy(trainingSessions.studentId),
        recent: await tx
          .select({
            sessionId: trainingSessions.id,
            studentId: trainingSessions.studentId,
            studentName: students.name,
            planName: trainingSessions.planName,
            workoutName: trainingSessions.workoutName,
            workoutPosition: trainingSessions.workoutPosition,
            day: trainingSessions.day,
            status: trainingSessions.status,
            hasFeedback: sql<boolean>`${trainingSessions.feedbackAt} IS NOT NULL`,
          })
          .from(trainingSessions)
          .innerJoin(
            students,
            and(
              eq(students.id, trainingSessions.studentId),
              eq(students.organizationId, organizationId),
            ),
          )
          .where(eq(trainingSessions.organizationId, organizationId))
          .orderBy(desc(trainingSessions.startedAt))
          .limit(recentLimit),
      }),
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
}
