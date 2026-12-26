import { z } from 'zod';

const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .describe('`YYYY-MM`, in the time zone of Brasília.');

export const frequencyQuery = z.object({
  month: month.optional().describe('The current month when absent.'),
});
export type FrequencyQuery = z.infer<typeof frequencyQuery>;

export const frequencyResponse = z.object({
  frequency: z
    .object({
      month,
      firstMonth: month.describe('Month of the activation.'),
      currentMonth: month,
      until: z.iso.date().describe('Last day considered.'),
      completed: z.number().int().nonnegative(),
      expected: z.number().nonnegative().describe('One decimal place.'),
      percent: z
        .number()
        .int()
        .nonnegative()
        .nullable()
        .describe('No ceiling. `null` when nothing was expected.'),
    })
    .nullable()
    .describe('`null` for a student who never activated the access.'),
});
export type FrequencyResponse = z.infer<typeof frequencyResponse>;
