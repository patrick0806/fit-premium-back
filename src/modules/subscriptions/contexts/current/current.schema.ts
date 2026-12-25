import { z } from 'zod';
import { Plan, SubscriptionStatus } from '@config/database/schema';

export const currentSubscriptionResponse = z.object({
  plan: z.enum(Plan).describe('Plan of the organization.'),
  status: z.enum(SubscriptionStatus).describe('Subscription status.'),
  trialEndsAt: z.iso.datetime().describe('End of the trial period.'),
  blocked: z.boolean().describe('Whether private operations are refused.'),
  students: z
    .object({
      active: z.int().describe('Active students, the ones that take a seat.'),
      limit: z.int().describe('Seats of the plan.'),
      available: z.int().min(0).describe('Free seats.'),
    })
    .describe('Seat usage.'),
});
export type CurrentSubscriptionResponseDto = z.infer<
  typeof currentSubscriptionResponse
>;
