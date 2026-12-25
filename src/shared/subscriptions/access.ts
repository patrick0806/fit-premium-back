import { SubscriptionStatus } from '@config/database/schema';

export interface AccessState {
  status: SubscriptionStatus;
  trialEndsAt: Date;
}

/** Blocking is off without an instant, and before it. */
export function isEnforced(enforcedFrom: Date | null, now: Date): boolean {
  return enforcedFrom !== null && now >= enforcedFrom;
}

/**
 * Whether the organization may not operate. The trial ends by its date, with no
 * job changing the status. `CANCELED` keeps access until billing moves it to
 * `EXPIRED` at the end of the paid period.
 */
export function isBlocked(
  subscription: AccessState,
  now: Date,
  enforcedFrom: Date | null,
): boolean {
  if (!isEnforced(enforcedFrom, now)) {
    return false;
  }
  switch (subscription.status) {
    case SubscriptionStatus.TRIAL:
      return now >= subscription.trialEndsAt;
    case SubscriptionStatus.SUSPENDED:
    case SubscriptionStatus.EXPIRED:
      return true;
    default:
      return false;
  }
}
