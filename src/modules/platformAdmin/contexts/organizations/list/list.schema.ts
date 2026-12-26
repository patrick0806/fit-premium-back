import { z } from 'zod';
import { Plan } from '@config/database/schema';
import { PaginatedResponseSchema } from '@shared/dtos/pagination.dto';
import { organizationSummary } from '@shared/platformAdmin/organizationView';
import { SITUATIONS } from '@shared/platformAdmin/situation';
import { hasNoNul } from '@shared/validation/text';

export const listOrganizationsSchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .refine(hasNoNul, 'Invalid text')
    .optional()
    .describe('Part of the organization name, owner name or owner email.'),
  status: z.enum(SITUATIONS).optional(),
  plan: z.enum(Plan).optional(),
  page: z.coerce.number().int().positive().max(100_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type ListOrganizationsDto = z.infer<typeof listOrganizationsSchema>;

export const listOrganizationsResponse =
  PaginatedResponseSchema(organizationSummary);
export type ListOrganizationsResponseDto = z.infer<
  typeof listOrganizationsResponse
>;
