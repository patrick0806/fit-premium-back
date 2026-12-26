import { SubscriptionStatus } from '@config/database/schema';

/** The status of the subscription, with the trial told apart by its date. */
export const SITUATIONS = [
  'TRIAL',
  'TRIAL_ENDED',
  'ACTIVE',
  'PAYMENT_PENDING',
  'SUSPENDED',
  'CANCELED',
  'EXPIRED',
] as const;
export type Situation = (typeof SITUATIONS)[number];

export const situationOf = (
  { status, trialEndsAt }: { status: SubscriptionStatus; trialEndsAt: Date },
  now: Date,
): Situation =>
  status === SubscriptionStatus.TRIAL && trialEndsAt <= now
    ? 'TRIAL_ENDED'
    : status;
