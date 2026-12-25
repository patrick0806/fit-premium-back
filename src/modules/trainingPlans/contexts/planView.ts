import { z } from 'zod';
import {
  ExerciseCategory,
  ExerciseTarget,
  MuscleGroup,
} from '@config/database/schema';
import type {
  ExerciseRow,
  PlanTree,
} from '@shared/repository/trainingPlans.repository';

const exerciseView = z.object({
  id: z.uuid(),
  name: z.string(),
  muscleGroup: z.enum(MuscleGroup),
  category: z.enum(ExerciseCategory),
  instructions: z.string().nullable(),
  videoUrl: z.string().nullable(),
  hasFile: z.boolean().describe('Ask for its temporary address when opening.'),
  sets: z.number().int(),
  target: z.enum(ExerciseTarget),
  repsMin: z.number().int().nullable(),
  repsMax: z.number().int().nullable(),
  durationSeconds: z.number().int().nullable(),
  loadKg: z.number().nullable(),
  restSeconds: z.number().int().nullable(),
  notes: z.string().nullable(),
});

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

/** Field by field: nothing of the rows goes out by accident. */
const exercise = (item: ExerciseRow) => ({
  id: item.id,
  name: item.name,
  muscleGroup: item.muscleGroup,
  category: item.category,
  instructions: item.instructions,
  videoUrl: item.videoUrl,
  hasFile: item.mediaId !== null,
  sets: item.sets,
  target: item.target,
  repsMin: item.repsMin,
  repsMax: item.repsMax,
  durationSeconds: item.durationSeconds,
  loadKg: item.loadKg,
  restSeconds: item.restSeconds,
  notes: item.notes,
});

export const workoutsOf = (plan: PlanTree) =>
  plan.workouts.map((workout) => ({
    id: workout.id,
    name: workout.name,
    exercises: workout.exercises.map(exercise),
  }));

export const toPlanView = (plan: PlanTree): PlanView => ({
  id: plan.id,
  revision: plan.revision,
  name: plan.name,
  updatedAt: plan.updatedAt.toISOString(),
  workouts: workoutsOf(plan),
});
