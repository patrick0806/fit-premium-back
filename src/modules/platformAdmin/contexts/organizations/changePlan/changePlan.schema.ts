import { z } from 'zod';
import { MAX_STUDENT_LIMIT, Plan } from '@config/database/schema';
import { hasNoNul } from '@shared/validation/text';

export const changePlanSchema = z
  .object({
    plan: z.enum(Plan),
    studentLimit: z
      .number()
      .int()
      .min(1)
      .max(MAX_STUDENT_LIMIT)
      .optional()
      .describe('Required for Business, refused otherwise.'),
    priceCents: z
      .number()
      .int()
      .min(0)
      .max(100_000_000)
      .nullable()
      .optional()
      .describe('Reference price of a Business. Charges nothing.'),
    reason: z.string().trim().min(3).max(500).refine(hasNoNul, 'Invalid text'),
  })
  .superRefine(({ plan, studentLimit, priceCents }, context) => {
    const business = plan === Plan.BUSINESS;
    if (business === (studentLimit === undefined)) {
      context.addIssue({
        code: 'custom',
        path: ['studentLimit'],
        message: business ? 'Required for Business' : 'Only for Business',
      });
    }
    if (!business && priceCents != null) {
      context.addIssue({
        code: 'custom',
        path: ['priceCents'],
        message: 'Only for Business',
      });
    }
  });
export type ChangePlanDto = z.infer<typeof changePlanSchema>;
