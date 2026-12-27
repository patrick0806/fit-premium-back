import { z } from 'zod';
import { previewFields } from './preview';
import {
  ExerciseCategory,
  MediaKind,
  MuscleGroup,
} from '@config/database/schema';
import { hasNoNul, isPlainLine, isVisible } from '@shared/validation/text';

/** `https` without credentials. The server never opens the address. */
export const isSafeLink = (value: string) => {
  if (!isPlainLine(value) || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
};

/** Absent and empty, also after trimming, both mean no value. */
const optional = <T extends z.ZodType<string>>(schema: T) =>
  schema.nullish().transform((value) => value || null);

export const exerciseNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((value) => isPlainLine(value) && isVisible(value), 'Invalid text');

export const instructionsSchema = z
  .string()
  .trim()
  .max(2000)
  .refine(hasNoNul, 'Invalid text');

export const videoUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === '' || isSafeLink(value), 'Use an https link');

/** Also the body of the update: what is not sent is cleared. */
export const exerciseSchema = z.object({
  name: exerciseNameSchema,
  muscleGroup: z.enum(MuscleGroup),
  category: z.enum(ExerciseCategory),
  instructions: optional(instructionsSchema),
  videoUrl: optional(videoUrlSchema),
  mediaId: z
    .uuid()
    .nullish()
    .transform((value) => value ?? null),
});
export type ExerciseDto = z.output<typeof exerciseSchema>;

export const SCOPES = ['GLOBAL', 'OWN'] as const;

const summaryFields = {
  id: z.uuid(),
  name: z.string(),
  muscleGroup: z.enum(MuscleGroup),
  category: z.enum(ExerciseCategory),
  scope: z.enum(SCOPES),
};

export const exerciseSummary = z.object({
  ...summaryFields,
  hasMedia: z.boolean().describe('Has a file or an external link.'),
  ...previewFields,
});

export const exerciseDetail = z.object({
  ...summaryFields,
  instructions: z.string().nullable(),
  videoUrl: z.string().nullable(),
  media: z
    .object({
      id: z.uuid(),
      kind: z.enum(MediaKind),
      animation: z.boolean().describe('Played on its own, in a loop.'),
      url: z.string().describe('Temporary address of the file.'),
      expiresAt: z.iso.datetime(),
    })
    .nullable(),
});
export type ExerciseDetail = z.infer<typeof exerciseDetail>;
