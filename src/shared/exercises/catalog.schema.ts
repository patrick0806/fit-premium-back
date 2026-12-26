import { z } from 'zod';
import { ExerciseCategory, MuscleGroup } from '@config/database/schema';
import {
  exerciseNameSchema,
  instructionsSchema,
  videoUrlSchema,
} from './exercise.schema';

const entry = z.strictObject({
  /** Identifies the exercise between syncs: never reuse or rename it. */
  key: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: exerciseNameSchema,
  muscleGroup: z.enum(MuscleGroup),
  category: z.enum(ExerciseCategory),
  instructions: instructionsSchema.optional(),
  videoUrl: videoUrlSchema.optional(),
});
export type CatalogEntry = z.infer<typeof entry>;

export const catalogSchema = z
  .array(entry)
  .min(1, 'The catalog cannot be empty')
  .superRefine((entries, context) => {
    const seen = new Set<string>();
    entries.forEach(({ key }, index) => {
      if (seen.has(key)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'key'],
          message: `Repeated key "${key}"`,
        });
      }
      seen.add(key);
    });
  });

/** Validates the whole file, naming each invalid item. */
export function parseCatalog(input: unknown): CatalogEntry[] {
  const result = readCatalog(input);
  if (result.entries) return result.entries;
  throw new Error(`Invalid catalog:\n${result.problems.join('\n')}`);
}

export function readCatalog(
  input: unknown,
): { entries: CatalogEntry[] } | { entries?: undefined; problems: string[] } {
  const result = catalogSchema.safeParse(input);
  if (result.success) return { entries: result.data };
  const problems = result.error.issues.map((issue) => {
    const [index, field] = issue.path;
    if (typeof index !== 'number') return issue.message;
    const key = (input as { key?: string }[])[index]?.key;
    const name = key ? ` (${key})` : '';
    return `item ${index + 1}${name}, ${String(field ?? '')}: ${issue.message}`;
  });
  return { problems };
}
