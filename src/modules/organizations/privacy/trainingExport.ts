import { asc, inArray, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  trainingExercises,
  trainingPlans,
  trainingSessionExercises,
  trainingSessions,
  trainingSessionSets,
  trainingWorkouts,
} from '@config/database/schema';

/** Drops the keys that only served to join the rows. */
const without = <T extends object, K extends keyof T>(row: T, ...keys: K[]) =>
  Object.fromEntries(
    Object.entries(row).filter(([key]) => !keys.includes(key as K)),
  ) as Omit<T, K>;

/*
 * Columns are chosen one by one, never the whole row, so that a new column does
 * not leak into an export by itself.
 */
const prescription = <
  T extends typeof trainingExercises | typeof trainingSessionExercises,
>(
  table: T,
) => ({
  id: table.id,
  name: table.name,
  muscleGroup: table.muscleGroup,
  category: table.category,
  instructions: table.instructions,
  videoUrl: table.videoUrl,
  sets: table.sets,
  target: table.target,
  repsMin: table.repsMin,
  repsMax: table.repsMax,
  durationSeconds: table.durationSeconds,
  loadKg: table.loadKg,
  restSeconds: table.restSeconds,
  notes: table.notes,
  joinedToPrevious: table.joinedToPrevious,
});

/** Plans (of students or templates) with workouts and exercises. */
export async function exportPlans(db: NodePgDatabase, where: SQL) {
  const plans = await db
    .select({
      id: trainingPlans.id,
      name: trainingPlans.name,
      createdAt: trainingPlans.createdAt,
      updatedAt: trainingPlans.updatedAt,
    })
    .from(trainingPlans)
    .where(where)
    .orderBy(asc(trainingPlans.createdAt));
  const workouts = await db
    .select({
      id: trainingWorkouts.id,
      planId: trainingWorkouts.planId,
      name: trainingWorkouts.name,
    })
    .from(trainingWorkouts)
    .where(
      inArray(
        trainingWorkouts.planId,
        plans.map((plan) => plan.id),
      ),
    )
    .orderBy(asc(trainingWorkouts.position));
  const exercises = await db
    .select({
      workoutId: trainingExercises.workoutId,
      ...prescription(trainingExercises),
    })
    .from(trainingExercises)
    .where(
      inArray(
        trainingExercises.workoutId,
        workouts.map((item) => item.id),
      ),
    )
    .orderBy(asc(trainingExercises.position));

  return plans.map(({ id, ...plan }) => ({
    ...plan,
    workouts: workouts
      .filter((workout) => workout.planId === id)
      .map((workout) => ({
        name: workout.name,
        exercises: exercises
          .filter((exercise) => exercise.workoutId === workout.id)
          .map((exercise) => without(exercise, 'id', 'workoutId')),
      })),
  }));
}

/** What was actually done, with every set recorded. */
export async function exportSessions(db: NodePgDatabase, where: SQL) {
  const sessions = await db
    .select({
      id: trainingSessions.id,
      status: trainingSessions.status,
      day: trainingSessions.day,
      planName: trainingSessions.planName,
      workoutName: trainingSessions.workoutName,
      startedAt: trainingSessions.startedAt,
      completedAt: trainingSessions.completedAt,
      effort: trainingSessions.effort,
      feedback: trainingSessions.feedback,
      feedbackAt: trainingSessions.feedbackAt,
    })
    .from(trainingSessions)
    .where(where)
    .orderBy(asc(trainingSessions.startedAt));
  const exercises = await db
    .select({
      sessionId: trainingSessionExercises.sessionId,
      ...prescription(trainingSessionExercises),
    })
    .from(trainingSessionExercises)
    .where(
      inArray(
        trainingSessionExercises.sessionId,
        sessions.map((session) => session.id),
      ),
    )
    .orderBy(asc(trainingSessionExercises.position));
  const sets = await db
    .select({
      exerciseId: trainingSessionSets.sessionExerciseId,
      setNumber: trainingSessionSets.setNumber,
      loadKg: trainingSessionSets.loadKg,
      reps: trainingSessionSets.reps,
      doneAt: trainingSessionSets.doneAt,
    })
    .from(trainingSessionSets)
    .where(
      inArray(
        trainingSessionSets.sessionExerciseId,
        exercises.map((exercise) => exercise.id),
      ),
    )
    .orderBy(asc(trainingSessionSets.setNumber));

  return sessions.map(({ id, ...session }) => ({
    ...session,
    exercises: exercises
      .filter((exercise) => exercise.sessionId === id)
      .map((exercise) => ({
        ...without(exercise, 'id', 'sessionId'),
        done: sets
          .filter((set) => set.exerciseId === exercise.id)
          .map((set) => without(set, 'exerciseId')),
      })),
  }));
}
