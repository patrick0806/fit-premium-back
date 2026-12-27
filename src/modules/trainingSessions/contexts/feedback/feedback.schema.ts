import { z } from 'zod';

export const feedbackSchema = z
  .object({
    effort: z
      .number()
      .int()
      .min(1)
      .max(5)
      .nullable()
      .default(null)
      .describe('Perceived effort: 1 very light, 5 maximum.'),
    comment: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .default(null)
      .transform((value) => value || null),
  })
  .refine(({ effort, comment }) => effort !== null || comment !== null, {
    message: 'Send the effort, a comment or both',
    path: ['effort'],
  });
export type FeedbackDto = z.infer<typeof feedbackSchema>;
