import { z } from 'zod';
import { hasNoNul } from '@shared/validation/text';

export const studentNotesSchema = z.object({
  notes: z
    .string()
    .transform((value) => value.replace(/\r\n?/g, '\n').trim())
    .pipe(z.string().max(5000).refine(hasNoNul, 'Invalid text'))
    .describe('Internal note of the personal. Empty removes it.'),
});
export type StudentNotesDto = z.infer<typeof studentNotesSchema>;
