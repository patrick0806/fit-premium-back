import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, inArray, sql, sum } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  trainingSessionExercises,
  trainingSessions,
  trainingSessionSets,
  TrainingSessionStatus,
  type TrainingSession,
} from '@config/database/schema';
import type { Transaction } from './trainingPlanRows';
import {
  loadSession,
  ofStudent,
  oneSession,
  withDerivedStatus,
  type SessionTree,
} from './trainingSessionRows';
import { sessionWriter, type SessionWriter } from './trainingSessionWriter';

export {
  withDerivedStatus,
  type DoneSet,
  type SessionExercise,
  type SessionTree,
} from './trainingSessionRows';
export type {
  NewSession,
  SessionWriter,
  SetTarget,
} from './trainingSessionWriter';

export type SessionSummary = TrainingSession & {
  totalSets: number;
  doneSets: number;
};

/** Every query is restricted to the organization and student received. */
@Injectable()
export class TrainingSessionsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** All or nothing: an error thrown by `work` writes nothing. */
  transaction<T>(
    organizationId: string,
    work: (writer: SessionWriter) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction((tx) =>
      work(sessionWriter(tx, organizationId)),
    );
  }

  /** The session open today, or `null`. */
  findCurrent(
    organizationId: string,
    studentId: string,
  ): Promise<SessionTree | null> {
    return this.read(async (tx) => {
      const [session] = await tx
        .select()
        .from(trainingSessions)
        .where(
          and(
            ofStudent(organizationId, studentId),
            eq(trainingSessions.status, TrainingSessionStatus.IN_PROGRESS),
          ),
        );
      const open =
        session &&
        withDerivedStatus(session).status === TrainingSessionStatus.IN_PROGRESS;
      return open ? loadSession(tx, session) : null;
    });
  }

  findById(
    organizationId: string,
    studentId: string,
    sessionId: string,
  ): Promise<SessionTree | null> {
    return this.read(async (tx) => {
      const [session] = await tx
        .select()
        .from(trainingSessions)
        .where(oneSession(organizationId, studentId, sessionId));
      return session ? loadSession(tx, session) : null;
    });
  }

  /** Newest first. */
  list(
    organizationId: string,
    studentId: string,
    { page, pageSize }: { page: number; pageSize: number },
  ): Promise<{ rows: SessionSummary[]; total: number }> {
    return this.read(async (tx) => {
      const where = ofStudent(organizationId, studentId);
      const sessions = await tx
        .select()
        .from(trainingSessions)
        .where(where)
        .orderBy(desc(trainingSessions.startedAt), desc(trainingSessions.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      const [{ total }] = await tx
        .select({ total: count() })
        .from(trainingSessions)
        .where(where);
      const counts = await this.setCounts(
        tx,
        sessions.map((session) => session.id),
      );
      return {
        rows: sessions.map((session) => ({
          ...withDerivedStatus(session),
          totalSets: counts.get(session.id)?.total ?? 0,
          doneSets: counts.get(session.id)?.done ?? 0,
        })),
        total,
      };
    });
  }

  /** Where the sequence of workouts stands. */
  async findLastCompleted(organizationId: string, studentId: string) {
    const [session] = await this.db
      .select({
        planId: trainingSessions.planId,
        workoutId: trainingSessions.workoutId,
        workoutPosition: trainingSessions.workoutPosition,
      })
      .from(trainingSessions)
      .where(
        and(
          ofStudent(organizationId, studentId),
          eq(trainingSessions.status, TrainingSessionStatus.COMPLETED),
        ),
      )
      .orderBy(desc(trainingSessions.completedAt))
      .limit(1);
    return session ?? null;
  }

  /** `null` when the session is not of this student. */
  async findExerciseMedia(
    organizationId: string,
    studentId: string,
    sessionId: string,
    exerciseId: string,
  ) {
    const [row] = await this.db
      .select({
        status: trainingSessions.status,
        day: trainingSessions.day,
        mediaId: trainingSessionExercises.mediaId,
      })
      .from(trainingSessions)
      .leftJoin(
        trainingSessionExercises,
        and(
          eq(trainingSessionExercises.sessionId, trainingSessions.id),
          eq(trainingSessionExercises.id, exerciseId),
        ),
      )
      .where(oneSession(organizationId, studentId, sessionId));
    return row ? withDerivedStatus(row) : null;
  }

  private async setCounts(tx: Transaction, sessionIds: string[]) {
    if (!sessionIds.length) {
      return new Map<string, { total: number; done: number }>();
    }
    const e = trainingSessionExercises;
    // Counted per exercise first, so joining the sets does not repeat `sets`.
    const perExercise = tx
      .select({
        sessionId: e.sessionId,
        sets: e.sets,
        done: count(trainingSessionSets.setNumber).as('done'),
      })
      .from(e)
      .leftJoin(
        trainingSessionSets,
        eq(trainingSessionSets.sessionExerciseId, e.id),
      )
      .where(inArray(e.sessionId, sessionIds))
      .groupBy(e.id)
      .as('per_exercise');
    const rows = await tx
      .select({
        sessionId: perExercise.sessionId,
        total: sum(perExercise.sets).mapWith(Number),
        done: sql<number>`sum(${perExercise.done})`.mapWith(Number),
      })
      .from(perExercise)
      .groupBy(perExercise.sessionId);
    return new Map(rows.map((row) => [row.sessionId, row]));
  }

  /** One snapshot, so a write in progress is never seen halfway. */
  private read<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(work, {
      isolationLevel: 'repeatable read',
      accessMode: 'read only',
    });
  }
}
