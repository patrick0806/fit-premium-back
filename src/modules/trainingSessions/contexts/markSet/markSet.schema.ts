import { z } from 'zod';

/** The whole state of the set: an absent value is stored as not informed. */
export const markSetSchema = z.object({
  loadKg: z
    .number()
    .min(0)
    .max(999.99)
    .multipleOf(0.01)
    .nullish()
    .transform((value) => value ?? null),
  reps: z
    .number()
    .int()
    .min(0)
    .max(999)
    .nullish()
    .transform((value) => value ?? null),
});
export type MarkSetDto = z.output<typeof markSetSchema>;
