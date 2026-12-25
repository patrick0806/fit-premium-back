import { z } from 'zod';
import { PaginatedResponseSchema } from '@shared/dtos/pagination.dto';
import { hasNoNul } from '@shared/validation/text';

export const listTemplatesSchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .refine(hasNoNul, 'Invalid text')
    .optional()
    .describe('Part of the name, ignoring case and accents.'),
  page: z.coerce.number().int().positive().max(100_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type ListTemplatesDto = z.infer<typeof listTemplatesSchema>;

export const templateSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  updatedAt: z.iso.datetime(),
  workoutCount: z.number().int(),
  exerciseCount: z.number().int(),
});

export const listTemplatesResponse = PaginatedResponseSchema(templateSummary);
export type ListTemplatesResponseDto = z.infer<typeof listTemplatesResponse>;
