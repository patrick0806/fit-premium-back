import { z } from 'zod';

export const startSessionSchema = z.object({
  workoutId: z.uuid(),
  abandonSessionId: z
    .uuid()
    .optional()
    .describe('The session of today the student agreed to leave incomplete.'),
});
export type StartSessionDto = z.infer<typeof startSessionSchema>;
