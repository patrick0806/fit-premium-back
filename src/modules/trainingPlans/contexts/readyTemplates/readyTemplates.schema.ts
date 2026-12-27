import { z } from 'zod';

export const readyTemplatesResponse = z.array(
  z.object({
    key: z.string(),
    name: z.string(),
    description: z.string(),
    workouts: z.array(
      z.object({
        name: z.string(),
        exercises: z.array(
          z.object({
            name: z.string(),
            sets: z.number(),
            repsMin: z.number().nullable(),
            repsMax: z.number().nullable(),
            durationSeconds: z.number().nullable(),
            restSeconds: z.number(),
          }),
        ),
      }),
    ),
  }),
);

export const copiedTemplateResponse = z.object({ id: z.uuid() });
