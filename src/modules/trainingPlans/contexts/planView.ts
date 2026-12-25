import { z } from 'zod';
import type { PlanTree } from '@shared/repository/trainingPlans.repository';
import { exerciseView, toExerciseView } from '@shared/training/exerciseView';

export const workoutView = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  exercises: z.array(exerciseView),
});

export const planView = z.object({
  id: z.uuid(),
  revision: z.uuid().describe('Send it back when saving.'),
  name: z.string(),
  updatedAt: z.iso.datetime(),
  workouts: z.array(workoutView),
});
export type PlanView = z.infer<typeof planView>;

export const workoutsOf = (plan: PlanTree) =>
  plan.workouts.map((workout) => ({
    id: workout.id,
    name: workout.name,
    exercises: workout.exercises.map(toExerciseView),
  }));

export const toPlanView = (plan: PlanTree): PlanView => ({
  id: plan.id,
  revision: plan.revision,
  name: plan.name,
  updatedAt: plan.updatedAt.toISOString(),
  workouts: workoutsOf(plan),
});
