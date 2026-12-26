import { z } from 'zod';
import { MAX_STUDENT_LIMIT } from '@config/database/schema';

const plan = z.object({
  studentLimit: z.number().int().min(1).max(MAX_STUDENT_LIMIT),
  priceCents: z.number().int().min(0).max(100_000_000),
});

export const catalogResponse = z.object({ BASIC: plan, STANDARD: plan });
export type CatalogDto = z.infer<typeof catalogResponse>;

/** Both plans together, so their order can be checked. */
export const updateCatalogSchema = catalogResponse.refine(
  ({ BASIC, STANDARD }) => STANDARD.studentLimit > BASIC.studentLimit,
  {
    path: ['STANDARD', 'studentLimit'],
    message: 'Must be greater than the Basic limit',
  },
);
