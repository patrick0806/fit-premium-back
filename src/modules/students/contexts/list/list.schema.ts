import { z } from 'zod';
import { StudentStatus } from '@config/database/schema';
import { PaginatedResponseSchema } from '@shared/dtos/pagination.dto';
import { hasNoNul } from '@shared/validation/text';
import { studentSummary } from '../studentView';

export const listStudentsSchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .refine(hasNoNul, 'Invalid text')
    .optional()
    .describe('Part of the name or email, ignoring case and accents.'),
  status: z.enum(StudentStatus).optional(),
  sort: z.enum(['name', 'recent']).default('name'),
  page: z.coerce.number().int().positive().max(100_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type ListStudentsDto = z.infer<typeof listStudentsSchema>;

const total = z.number().int().nonnegative();

export const listStudentsResponse = PaginatedResponseSchema(
  studentSummary,
).extend({
  totals: z
    .object({
      PENDING: total,
      ACTIVE: total,
      SUSPENDED: total,
      ANAMNESIS_ONLY: total,
    })
    .describe('Of the whole organization, ignoring search and filter.'),
});
export type ListStudentsResponseDto = z.infer<typeof listStudentsResponse>;
