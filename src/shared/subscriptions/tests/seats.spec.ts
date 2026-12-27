import { describe, expect, it } from 'vitest';
import { Plan } from '@config/database/schema';
import { hasFreeSeat, priceCentsOf, seatUsage, studentLimitOf } from '../seats';

const catalog = {
  FREE: { studentLimit: 1, priceCents: 0 },
  BASIC: { studentLimit: 10, priceCents: 6000 },
  STANDARD: { studentLimit: 30, priceCents: 10000 },
};

describe('seats', () => {
  it.each([
    ['free seat', 3, 10, 7, true],
    ['last seat', 9, 10, 1, true],
    ['full', 10, 10, 0, false],
    ['above the limit', 12, 10, 0, false],
  ])('%s', (_case, active, limit, available, free) => {
    expect(seatUsage(limit, active)).toEqual({ active, limit, available });
    expect(hasFreeSeat(limit, active)).toBe(free);
  });

  it.each([
    [Plan.BASIC, null, null, 10, 6000],
    [Plan.STANDARD, null, null, 30, 10000],
    [Plan.BUSINESS, 80, 45000, 80, 45000],
    [Plan.BUSINESS, 80, null, 80, null],
  ])(
    'resolves limit and price of %s (%s, %s)',
    (plan, customStudentLimit, customPriceCents, limit, price) => {
      const subscription = { plan, customStudentLimit, customPriceCents };
      expect(studentLimitOf(subscription, catalog)).toBe(limit);
      expect(priceCentsOf(subscription, catalog)).toBe(price);
    },
  );
});
