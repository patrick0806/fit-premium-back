import { and, asc, desc, eq, inArray, isNotNull, or } from 'drizzle-orm';
import {
  trainingSessionExercises,
  trainingSessions,
  trainingSessionSets,
  TrainingSessionStatus,
  type TrainingSession,
} from '@config/database/schema';
import type { Transaction } from './trainingPlanRows';
import type { DoneSet } from './trainingSessionRows';

export type PreviousSets = { day: string; sets: DoneSet[] };

/**
 * For each name, what the student informed in the latest completed session
 * that has it. Restricted to the organization and student of `session`.
 */
export async function loadPreviousSets(
  tx: Transaction,
  { organizationId, studentId }: TrainingSession,
  names: string[],
): Promise<Map<string, PreviousSets>> {
  if (!names.length) return new Map();
  const e = trainingSessionExercises;
  const s = trainingSessionSets;
  const informed = or(isNotNull(s.loadKg), isNotNull(s.reps));
  const latest = await tx
    .selectDistinctOn([e.name], {
      id: e.id,
      name: e.name,
      day: trainingSessions.day,
    })
    .from(e)
    .innerJoin(trainingSessions, eq(trainingSessions.id, e.sessionId))
    .innerJoin(s, eq(s.sessionExerciseId, e.id))
    .where(
      and(
        eq(trainingSessions.organizationId, organizationId),
        eq(trainingSessions.studentId, studentId),
        eq(trainingSessions.status, TrainingSessionStatus.COMPLETED),
        inArray(e.name, names),
        informed,
      ),
    )
    .orderBy(e.name, desc(trainingSessions.completedAt));
  if (!latest.length) return new Map();
  const sets = await tx
    .select()
    .from(s)
    .where(
      and(
        inArray(
          s.sessionExerciseId,
          latest.map((row) => row.id),
        ),
        informed,
      ),
    )
    .orderBy(asc(s.setNumber));
  return new Map(
    latest.map(({ id, name, day }) => [
      name,
      {
        day,
        sets: sets
          .filter((set) => set.sessionExerciseId === id)
          .map(({ setNumber, loadKg, reps }) => ({ setNumber, loadKg, reps })),
      },
    ]),
  );
}
