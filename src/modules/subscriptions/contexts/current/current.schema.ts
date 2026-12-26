import { z } from 'zod';
import {
  CATALOG_PLANS,
  Plan,
  SubscriptionStatus,
} from '@config/database/schema';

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
  priceCents: z
    .int()
    .nullable()
    .describe('Indicative monthly price; null when negotiated without one.'),
  plans: z
    .array(
      z.object({
        plan: z.enum(CATALOG_PLANS),
        studentLimit: z.int(),
        priceCents: z.int(),
      }),
    )
    .describe('Plans of the catalog, with the current limits and prices.'),
});
export type CurrentSubscriptionResponseDto = z.infer<
  typeof currentSubscriptionResponse
>;
