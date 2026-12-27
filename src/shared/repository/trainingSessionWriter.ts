import { and, eq } from 'drizzle-orm';
import {
  trainingSessionExercises,
  trainingSessions,
  trainingSessionSets,
  TrainingSessionStatus,
  type TrainingSession,
  type TrainingSessionExercise,
} from '@config/database/schema';
import type { ExerciseRow, PlanTree, Transaction } from './trainingPlanRows';
import { planWriter } from './trainingPlanWriter';
import {
  ofStudent,
  oneSession,
  withDerivedStatus,
} from './trainingSessionRows';

export interface NewSession {
  studentId: string;
  day: string;
  startedAt: Date;
  planId: string;
  planName: string;
  workoutId: string;
  workoutName: string | null;
  workoutPosition: number;
  exercises: ExerciseRow[];
}

export interface SetValues {
  sessionExerciseId: string;
  setNumber: number;
  loadKg: number | null;
  reps: number | null;
}

export type SetTarget = Pick<TrainingSessionExercise, 'id' | 'sets' | 'target'>;

/** What can be read and written while a session is being changed. */
export interface SessionWriter {
  /** Serializes with the changes to the plan and to other starts. */
  lockStudent(studentId: string): Promise<boolean>;
  /** Call `lockStudent` first. */
  findPlan(studentId: string): Promise<PlanTree | null>;
  /** The one stored as open, which may be of another day. */
  lockOpen(studentId: string): Promise<TrainingSession | null>;
  /** Holds the session until the end: nothing else writes to it meanwhile. */
  lockSession(
    studentId: string,
    sessionId: string,
  ): Promise<TrainingSession | null>;
  /** Stops holding the files of the session. */
  close(
    sessionId: string,
    status: TrainingSessionStatus.COMPLETED | TrainingSessionStatus.INCOMPLETE,
    completedAt?: Date,
  ): Promise<void>;
  saveFeedback(
    sessionId: string,
    values: { effort: number | null; feedback: string | null },
  ): Promise<void>;
  insert(session: NewSession): Promise<string>;
  /** In the order of the workout. */
  exercisesOf(sessionId: string): Promise<SetTarget[]>;
  hasSet(sessionExerciseId: string, setNumber: number): Promise<boolean>;
  /** Writing a done set again changes only its values. */
  saveSet(set: SetValues): Promise<void>;
  removeSet(sessionExerciseId: string, setNumber: number): Promise<void>;
}

export function sessionWriter(
  tx: Transaction,
  organizationId: string,
): SessionWriter {
  const plans = planWriter(tx, organizationId);
  const e = trainingSessionExercises;
  const s = trainingSessionSets;
  const oneSet = (sessionExerciseId: string, setNumber: number) =>
    and(eq(s.sessionExerciseId, sessionExerciseId), eq(s.setNumber, setNumber));

  return {
    lockStudent: (studentId) => plans.lockStudent(studentId),
    findPlan: (studentId) => plans.findStudentPlan(studentId),

    async lockOpen(studentId) {
      const [session] = await tx
        .select()
        .from(trainingSessions)
        .where(
          and(
            ofStudent(organizationId, studentId),
            eq(trainingSessions.status, TrainingSessionStatus.IN_PROGRESS),
          ),
        )
        .for('update');
      return session ? withDerivedStatus(session) : null;
    },

    async lockSession(studentId, sessionId) {
      const [session] = await tx
        .select()
        .from(trainingSessions)
        .where(oneSession(organizationId, studentId, sessionId))
        .for('update');
      return session ? withDerivedStatus(session) : null;
    },

    async close(sessionId, status, completedAt) {
      await tx
        .update(trainingSessions)
        .set({ status, completedAt: completedAt ?? null })
        .where(
          and(
            eq(trainingSessions.organizationId, organizationId),
            eq(trainingSessions.id, sessionId),
          ),
        );
      await tx
        .update(e)
        .set({ mediaId: null })
        .where(eq(e.sessionId, sessionId));
    },

    async saveFeedback(sessionId, values) {
      await tx
        .update(trainingSessions)
        .set({ ...values, feedbackAt: new Date() })
        .where(
          and(
            eq(trainingSessions.organizationId, organizationId),
            eq(trainingSessions.id, sessionId),
          ),
        );
    },

    async insert({ exercises, ...session }) {
      const [{ id }] = await tx
        .insert(trainingSessions)
        .values({ ...session, organizationId })
        .returning({ id: trainingSessions.id });
      await tx.insert(e).values(
        exercises.map(({ id: _id, exerciseId: _e, ...exercise }, position) => ({
          ...exercise,
          sessionId: id,
          position,
        })),
      );
      return id;
    },

    exercisesOf(sessionId) {
      return tx
        .select({ id: e.id, sets: e.sets, target: e.target })
        .from(e)
        .where(eq(e.sessionId, sessionId))
        .orderBy(e.position);
    },

    async hasSet(sessionExerciseId, setNumber) {
      const rows = await tx
        .select({ setNumber: s.setNumber })
        .from(s)
        .where(oneSet(sessionExerciseId, setNumber));
      return rows.length > 0;
    },

    async saveSet(set) {
      await tx
        .insert(s)
        .values({ ...set, doneAt: new Date() })
        .onConflictDoUpdate({
          target: [s.sessionExerciseId, s.setNumber],
          set: { loadKg: set.loadKg, reps: set.reps },
        });
    },

    async removeSet(sessionExerciseId, setNumber) {
      await tx.delete(s).where(oneSet(sessionExerciseId, setNumber));
    },
  };
}
