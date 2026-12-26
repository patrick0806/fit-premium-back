import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  trainingSessionExercises,
  trainingSessions,
  trainingSessionSets,
  TrainingSessionStatus,
  type TrainingSession,
  type TrainingSessionExercise,
  type TrainingSessionSet,
} from '@config/database/schema';
import type { MediaRecords } from '@shared/exercises/preview';
import { sessionStatus } from '@shared/training/sessionDay';
import { loadMedia } from './mediaRecords';
import { loadPreviousSets, type PreviousSets } from './previousSets';
import type { Transaction } from './trainingPlanRows';

export type DoneSet = Pick<TrainingSessionSet, 'setNumber' | 'loadKg' | 'reps'>;
export type SessionExercise = Omit<TrainingSessionExercise, 'sessionId'> & {
  doneSets: DoneSet[];
  /** Only while the session is open. */
  previous?: PreviousSets;
};
export type SessionTree = TrainingSession & {
  exercises: SessionExercise[];
  media?: MediaRecords;
};

export const ofStudent = (organizationId: string, studentId: string) =>
  and(
    eq(trainingSessions.organizationId, organizationId),
    eq(trainingSessions.studentId, studentId),
  );

export const oneSession = (
  organizationId: string,
  studentId: string,
  sessionId: string,
) =>
  and(ofStudent(organizationId, studentId), eq(trainingSessions.id, sessionId));

/**
 * The only way a session leaves the repository: an open one of another day
 * comes out as incomplete, even before anything is written.
 */
export const withDerivedStatus = <
  T extends { status: TrainingSessionStatus; day: string },
>(
  session: T,
  now: Date = new Date(),
): T => ({ ...session, status: sessionStatus(session, now) });

/** Exercises and done sets of a session already checked to be of the student. */
export async function loadSession(
  tx: Transaction,
  session: TrainingSession,
): Promise<SessionTree> {
  const exercises = await tx
    .select()
    .from(trainingSessionExercises)
    .where(eq(trainingSessionExercises.sessionId, session.id))
    .orderBy(asc(trainingSessionExercises.position));
  const sets = exercises.length
    ? await tx
        .select()
        .from(trainingSessionSets)
        .where(
          inArray(
            trainingSessionSets.sessionExerciseId,
            exercises.map((exercise) => exercise.id),
          ),
        )
        .orderBy(asc(trainingSessionSets.setNumber))
    : [];
  const media = await loadMedia(
    tx,
    exercises.map((exercise) => exercise.mediaId),
  );
  const derived = withDerivedStatus(session);
  const previous =
    derived.status === TrainingSessionStatus.IN_PROGRESS
      ? await loadPreviousSets(
          tx,
          session,
          exercises.map((exercise) => exercise.name),
        )
      : undefined;
  return {
    media,
    ...derived,
    exercises: exercises.map(({ sessionId: _s, ...exercise }) => ({
      ...exercise,
      previous: previous?.get(exercise.name),
      doneSets: sets
        .filter((set) => set.sessionExerciseId === exercise.id)
        .map(({ setNumber, loadKg, reps }) => ({ setNumber, loadKg, reps })),
    })),
  };
}
