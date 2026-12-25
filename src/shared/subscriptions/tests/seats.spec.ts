import { describe, expect, it } from 'vitest';
import { Plan } from '@config/database/schema';
import { hasFreeSeat, seatUsage } from '../seats';

describe('seats', () => {
  it.each([
    ['free seat', Plan.BASIC, 3, 10, 7, true],
    ['last seat', Plan.BASIC, 9, 10, 1, true],
    ['full', Plan.BASIC, 10, 10, 0, false],
    ['above the limit', Plan.BASIC, 12, 10, 0, false],
    ['standard plan', Plan.STANDARD, 29, 30, 1, true],
  ])('%s', (_case, plan, active, limit, available, free) => {
    expect(seatUsage(plan, active)).toEqual({ active, limit, available });
    expect(hasFreeSeat(plan, active)).toBe(free);
  });
});
