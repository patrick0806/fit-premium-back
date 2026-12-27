import { and, asc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  trainingExercises,
  trainingPlans,
  trainingWorkouts,
  type TrainingExercise,
  type TrainingPlan,
  type TrainingWorkout,
} from '@config/database/schema';
import type { MediaRecords } from '@shared/exercises/preview';
import { loadMedia } from './mediaRecords';

export type Transaction = Parameters<
  Parameters<NodePgDatabase['transaction']>[0]
>[0];

/** What is written of an exercise: its place comes from the list it is in. */
export type ExerciseRow = Omit<TrainingExercise, 'workoutId' | 'position'>;
export type WorkoutRow = Pick<TrainingWorkout, 'id' | 'name'> & {
  exercises: ExerciseRow[];
};
export interface PlanRows {
  name: string;
  workouts: WorkoutRow[];
}
export type PlanTree = PlanRows &
  Pick<TrainingPlan, 'id' | 'studentId' | 'revision' | 'updatedAt'> & {
    media?: MediaRecords;
  };

/** Workouts and exercises of a plan already checked to be of the organization. */
export async function loadTree(
  tx: Transaction,
  plan: TrainingPlan,
): Promise<PlanTree> {
  const workouts = await tx
    .select()
    .from(trainingWorkouts)
    .where(eq(trainingWorkouts.planId, plan.id))
    .orderBy(asc(trainingWorkouts.position));
  const items = workouts.length
    ? await tx
        .select()
        .from(trainingExercises)
        .where(
          inArray(
            trainingExercises.workoutId,
            workouts.map((workout) => workout.id),
          ),
        )
        .orderBy(asc(trainingExercises.position))
    : [];
  const media = await loadMedia(
    tx,
    items.map((item) => item.mediaId),
  );
  return {
    media,
    id: plan.id,
    studentId: plan.studentId,
    revision: plan.revision,
    updatedAt: plan.updatedAt,
    name: plan.name,
    workouts: workouts.map(({ id, name }) => ({
      id,
      name,
      exercises: items
        .filter((item) => item.workoutId === id)
        .map(({ workoutId: _w, position: _p, ...item }) => item),
    })),
  };
}

const excluded = (column: { name: string }) =>
  sql.raw(`excluded."${column.name}"`);

/**
 * Writes the whole content of a plan, keeping the ids received. Rows of the
 * plan that are not received are removed. Ids must be of this plan or new.
 */
export async function writeContent(
  tx: Transaction,
  planId: string,
  workouts: WorkoutRow[],
) {
  await tx
    .insert(trainingWorkouts)
    .values(
      workouts.map(({ id, name }, position) => ({
        id,
        planId,
        name,
        position,
      })),
    )
    .onConflictDoUpdate({
      target: trainingWorkouts.id,
      set: {
        name: excluded(trainingWorkouts.name),
        position: excluded(trainingWorkouts.position),
      },
    });
  const items = workouts.flatMap((workout) =>
    workout.exercises.map((item, position) => ({
      ...item,
      workoutId: workout.id,
      position,
    })),
  );
  const t = trainingExercises;
  // The copied exercise of a kept item never changes, only how it is done.
  await tx
    .insert(t)
    .values(items)
    .onConflictDoUpdate({
      target: t.id,
      set: {
        workoutId: excluded(t.workoutId),
        position: excluded(t.position),
        sets: excluded(t.sets),
        target: excluded(t.target),
        repsMin: excluded(t.repsMin),
        repsMax: excluded(t.repsMax),
        durationSeconds: excluded(t.durationSeconds),
        loadKg: excluded(t.loadKg),
        restSeconds: excluded(t.restSeconds),
        notes: excluded(t.notes),
        joinedToPrevious: excluded(t.joinedToPrevious),
      },
    });

  const ofPlan = tx
    .select({ id: trainingWorkouts.id })
    .from(trainingWorkouts)
    .where(eq(trainingWorkouts.planId, planId));
  await tx.delete(t).where(
    and(
      inArray(t.workoutId, ofPlan),
      notInArray(
        t.id,
        items.map((item) => item.id),
      ),
    ),
  );
  await tx.delete(trainingWorkouts).where(
    and(
      eq(trainingWorkouts.planId, planId),
      notInArray(
        trainingWorkouts.id,
        workouts.map((workout) => workout.id),
      ),
    ),
  );
}

export const ofOrganization = (organizationId: string) =>
  eq(trainingPlans.organizationId, organizationId);
