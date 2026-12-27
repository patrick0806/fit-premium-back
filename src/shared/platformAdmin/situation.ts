import { SubscriptionStatus } from '@config/database/schema';

/** What the administrator filters by: the status of the subscription. */
export const SITUATIONS = [
  'FREE',
  'ACTIVE',
  'PAYMENT_PENDING',
  'SUSPENDED',
  'CANCELED',
] as const satisfies readonly `${SubscriptionStatus}`[];
export type Situation = (typeof SITUATIONS)[number];
