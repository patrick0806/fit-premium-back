import { describe, expect, it } from 'vitest';
import { SubscriptionStatus } from '@config/database/schema';
import { isBlocked } from '../access';

describe('isBlocked', () => {
  it.each([
    [SubscriptionStatus.FREE, false],
    [SubscriptionStatus.ACTIVE, false],
    [SubscriptionStatus.PAYMENT_PENDING, false],
    [SubscriptionStatus.CANCELED, false],
    [SubscriptionStatus.SUSPENDED, true],
  ])('%s is blocked: %s', (status, blocked) => {
    expect(isBlocked({ status })).toBe(blocked);
  });
});
