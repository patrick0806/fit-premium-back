import { z } from 'zod';
import { ExerciseCategory, MuscleGroup } from '@config/database/schema';
import { PaginatedResponseSchema } from '@shared/dtos/pagination.dto';
import { hasNoNul } from '@shared/validation/text';
import { exerciseSummary, SCOPES } from '../exercise.schema';

export const listExercisesSchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .refine(hasNoNul, 'Invalid text')
    .optional()
    .describe('Part of the name, ignoring case and accents.'),
  scope: z.enum(SCOPES).optional(),
  muscleGroup: z.enum(MuscleGroup).optional(),
  category: z.enum(ExerciseCategory).optional(),
  page: z.coerce.number().int().positive().max(100_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type ListExercisesDto = z.infer<typeof listExercisesSchema>;

export const listExercisesResponse = PaginatedResponseSchema(exerciseSummary);
export type ListExercisesResponseDto = z.infer<typeof listExercisesResponse>;
