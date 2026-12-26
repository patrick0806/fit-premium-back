import { z } from 'zod';

export const progressQuery = z.object({
  range: z
    .enum(['30', '90', '180', 'all'])
    .default('30')
    .describe('Days ending today, or everything.'),
});
export type ProgressQuery = z.infer<typeof progressQuery>;

const count = z.number().int().nonnegative();
const load = z.number().nullable();
const reps = z.number().int().nullable();

export const progressResponse = z.object({
  totals: z.object({
    completed: count,
    previousCompleted: count.nullable(),
    volumeKg: z.number(),
    previousVolumeKg: z.number().nullable(),
  }),
  exercises: z.array(
    z.object({
      name: z.string(),
      points: z.array(z.object({ day: z.iso.date(), loadKg: load, reps })),
    }),
  ),
  records: z.array(
    z.object({
      name: z.string(),
      day: z.iso.date(),
      loadKg: z.number(),
      reps,
      sets: count,
    }),
  ),
  trainedDays: z.array(z.iso.date()),
  today: z.iso.date(),
  /** `null` while the access was not activated. */
  streak: z
    .object({
      current: count,
      best: count,
      week: z.object({
        done: count,
        planned: count,
        partial: z.boolean(),
        days: z.array(z.object({ day: z.iso.date(), completed: z.boolean() })),
      }),
    })
    .nullable(),
});
export type ProgressResponse = z.infer<typeof progressResponse>;
