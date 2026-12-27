import { SubscriptionStatus } from '@config/database/schema';

export interface AccessState {
  status: SubscriptionStatus;
}

/**
 * Whether the organization may not operate: only a suspension by the platform.
 * Missing payment blocks nobody, it takes the organization back to the free plan.
 */
export function isBlocked(subscription: AccessState): boolean {
  return subscription.status === SubscriptionStatus.SUSPENDED;
}
