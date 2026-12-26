import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, between, count, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  students,
  studentSuspensions,
  studentTrainingFrequencies,
  trainingSessionExercises,
  trainingSessions,
  trainingSessionSets,
  TrainingSessionStatus,
} from '@config/database/schema';
import type {
  FrequencyChange,
  Period,
  Suspension,
} from '@shared/training/monthlyFrequency';
import type { Transaction } from './trainingPlanRows';

/** What the monthly frequency reads of one student. */
export interface FrequencyReader {
  /** `null` while the student has not activated the access. */
  activatedAt(): Promise<Date | null>;
  changes(): Promise<FrequencyChange[]>;
  suspensions(): Promise<Suspension[]>;
  countCompleted(period: Period): Promise<number>;
  /** The done sets of the completed sessions, oldest first. */
  completedSets(): Promise<CompletedSet[]>;
}

export interface CompletedSet {
  sessionId: string;
  day: string;
  exercise: string;
  loadKg: number | null;
  reps: number | null;
}

const reader = (
  tx: Transaction,
  organizationId: string,
  studentId: string,
): FrequencyReader => ({
  async activatedAt() {
    const [row] = await tx
      .select({ activatedAt: students.activatedAt })
      .from(students)
      .where(
        and(
          eq(students.organizationId, organizationId),
          eq(students.id, studentId),
        ),
      );
    return row?.activatedAt ?? null;
  },

  changes: () =>
    tx
      .select({
        weeklyFrequency: studentTrainingFrequencies.weeklyFrequency,
        effectiveFrom: studentTrainingFrequencies.effectiveFrom,
      })
      .from(studentTrainingFrequencies)
      .where(
        and(
          eq(studentTrainingFrequencies.organizationId, organizationId),
          eq(studentTrainingFrequencies.studentId, studentId),
        ),
      ),

  suspensions: () =>
    tx
      .select({
        startedAt: studentSuspensions.startedAt,
        endedAt: studentSuspensions.endedAt,
      })
      .from(studentSuspensions)
      .where(
        and(
          eq(studentSuspensions.organizationId, organizationId),
          eq(studentSuspensions.studentId, studentId),
        ),
      ),

  async countCompleted({ from, until }) {
    const [{ total }] = await tx
      .select({ total: count() })
      .from(trainingSessions)
      .where(
        and(
          eq(trainingSessions.organizationId, organizationId),
          eq(trainingSessions.studentId, studentId),
          eq(trainingSessions.status, TrainingSessionStatus.COMPLETED),
          between(trainingSessions.day, from, until),
        ),
      );
    return total;
  },

  completedSets: () =>
    tx
      .select({
        sessionId: trainingSessions.id,
        day: trainingSessions.day,
        exercise: trainingSessionExercises.name,
        loadKg: trainingSessionSets.loadKg,
        reps: trainingSessionSets.reps,
      })
      .from(trainingSessions)
      .innerJoin(
        trainingSessionExercises,
        eq(trainingSessionExercises.sessionId, trainingSessions.id),
      )
      .innerJoin(
        trainingSessionSets,
        eq(trainingSessionSets.sessionExerciseId, trainingSessionExercises.id),
      )
      .where(
        and(
          eq(trainingSessions.organizationId, organizationId),
          eq(trainingSessions.studentId, studentId),
          eq(trainingSessions.status, TrainingSessionStatus.COMPLETED),
        ),
      )
      .orderBy(trainingSessions.day, trainingSessions.startedAt),
});

/** Read only, and every query restricted to the organization and student. */
@Injectable()
export class TrainingFrequencyRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** One snapshot, so sessions, plan and suspensions agree with each other. */
  read<T>(
    organizationId: string,
    studentId: string,
    work: (data: FrequencyReader) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(
      (tx) => work(reader(tx, organizationId, studentId)),
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
}
