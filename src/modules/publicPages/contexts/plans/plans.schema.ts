import { z } from 'zod';
import { Plan } from '@config/database/schema';

export const publicPlansResponse = z.object({
  plans: z.array(
    z.object({
      plan: z.enum([Plan.FREE, Plan.BASIC, Plan.STANDARD]),
      studentLimit: z.number().int(),
      priceCents: z.number().int(),
    }),
  ),
});
export type PublicPlansDto = z.infer<typeof publicPlansResponse>;
