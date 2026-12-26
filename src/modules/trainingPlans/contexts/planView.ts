import { z } from 'zod';
import type { MediaPreviews } from '@shared/exercises/preview';
import type { PlanTree } from '@shared/repository/trainingPlans.repository';
import { exerciseView, toExerciseView } from '@shared/training/exerciseView';

export const workoutView = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  exercises: z.array(exerciseView),
});

/** Only the owner's editor needs to know where each copy came from. */
const editableWorkoutView = workoutView.extend({
  exercises: z.array(
    exerciseView.extend({
      exerciseId: z
        .uuid()
        .nullable()
        .describe('Library exercise it was copied from; `null` once deleted.'),
    }),
  ),
});

export const planView = z.object({
  id: z.uuid(),
  revision: z.uuid().describe('Send it back when saving.'),
  name: z.string(),
  updatedAt: z.iso.datetime(),
  workouts: z.array(editableWorkoutView),
});
export type PlanView = z.infer<typeof planView>;

export const workoutsOf = (plan: PlanTree, previews?: MediaPreviews) =>
  plan.workouts.map((workout) => ({
    id: workout.id,
    name: workout.name,
    exercises: workout.exercises.map((item) => toExerciseView(item, previews)),
  }));

export const toPlanView = (
  plan: PlanTree,
  previews?: MediaPreviews,
): PlanView => ({
  id: plan.id,
  revision: plan.revision,
  name: plan.name,
  updatedAt: plan.updatedAt.toISOString(),
  workouts: plan.workouts.map((workout) => ({
    id: workout.id,
    name: workout.name,
    exercises: workout.exercises.map((item) => ({
      ...toExerciseView(item, previews),
      exerciseId: item.exerciseId,
    })),
  })),
});
