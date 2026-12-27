import { z } from 'zod';
import {
  ExerciseCategory,
  ExerciseTarget,
  MuscleGroup,
} from '@config/database/schema';
import {
  previewFields,
  previewOf,
  type MediaPreviews,
} from '@shared/exercises/preview';
import type { ExerciseRow } from '@shared/repository/trainingPlanRows';

export const exerciseView = z.object({
  id: z.uuid(),
  name: z.string(),
  muscleGroup: z.enum(MuscleGroup),
  category: z.enum(ExerciseCategory),
  instructions: z.string().nullable(),
  videoUrl: z.string().nullable(),
  hasFile: z.boolean().describe('Ask for its temporary address when opening.'),
  ...previewFields,
  sets: z.number().int(),
  target: z.enum(ExerciseTarget),
  repsMin: z.number().int().nullable(),
  repsMax: z.number().int().nullable(),
  durationSeconds: z.number().int().nullable(),
  loadKg: z.number().nullable(),
  restSeconds: z.number().int().nullable(),
  notes: z.string().nullable(),
  joinedToPrevious: z
    .boolean()
    .describe('Done in rounds with the exercise before it.'),
});

/** Field by field: nothing of the rows goes out by accident. */
export const toExerciseView = (
  item: Omit<ExerciseRow, 'exerciseId'>,
  previews?: MediaPreviews,
) => ({
  id: item.id,
  name: item.name,
  muscleGroup: item.muscleGroup,
  category: item.category,
  instructions: item.instructions,
  videoUrl: item.videoUrl,
  hasFile: item.mediaId !== null,
  ...previewOf(previews, item.mediaId),
  sets: item.sets,
  target: item.target,
  repsMin: item.repsMin,
  repsMax: item.repsMax,
  durationSeconds: item.durationSeconds,
  loadKg: item.loadKg,
  restSeconds: item.restSeconds,
  notes: item.notes,
  joinedToPrevious: item.joinedToPrevious,
});
