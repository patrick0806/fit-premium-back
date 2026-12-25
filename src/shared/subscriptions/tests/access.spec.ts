import { describe, expect, it } from 'vitest';
import { SubscriptionStatus } from '@config/database/schema';
import { isBlocked, isEnforced } from '../access';

const NOW = new Date('2027-01-10T12:00:00.000Z');
const FROM = new Date('2027-01-01T00:00:00.000Z');
const later = (ms: number) => new Date(NOW.getTime() + ms);

const state = (status: SubscriptionStatus, trialEndsAt = later(-1000)) => ({
  status,
  trialEndsAt,
});

describe('isBlocked', () => {
  it.each([
    [SubscriptionStatus.ACTIVE, false],
    [SubscriptionStatus.PAYMENT_PENDING, false],
    [SubscriptionStatus.CANCELED, false],
    [SubscriptionStatus.SUSPENDED, true],
    [SubscriptionStatus.EXPIRED, true],
    [SubscriptionStatus.TRIAL, true],
  ])('with an ended trial date, %s is blocked: %s', (status, blocked) => {
    expect(isBlocked(state(status), NOW, FROM)).toBe(blocked);
  });

  it('allows the trial until its end, exclusive', () => {
    expect(
      isBlocked(state(SubscriptionStatus.TRIAL, later(1)), NOW, FROM),
    ).toBe(false);
    expect(isBlocked(state(SubscriptionStatus.TRIAL, NOW), NOW, FROM)).toBe(
      true,
    );
  });

  it.each([null, later(1)])(
    'blocks nothing when enforcement starts at %s',
    (from) => {
      expect(isEnforced(from, NOW)).toBe(false);
      expect(isBlocked(state(SubscriptionStatus.EXPIRED), NOW, from)).toBe(
        false,
      );
    },
  );

  it('blocks from the configured instant on', () => {
    expect(isBlocked(state(SubscriptionStatus.EXPIRED), NOW, NOW)).toBe(true);
  });
});
