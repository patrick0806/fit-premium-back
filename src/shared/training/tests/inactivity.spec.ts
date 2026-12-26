import { describe, expect, it } from 'vitest';
import {
  INACTIVE_AFTER_DAYS,
  inactiveDays,
  type TrainingHistory,
} from '../inactivity';

/** Noon of the 20th in Brasília. */
const NOW = new Date('2026-12-20T15:00:00Z');
const at = (day: string) => new Date(`${day}T15:00:00Z`);
const plan = (day: string, weeklyFrequency: number | null = 3) => ({
  weeklyFrequency,
  effectiveFrom: at(day),
});

const days = (overrides: Partial<TrainingHistory> = {}) =>
  inactiveDays(
    {
      activatedAt: at('2026-11-01'),
      changes: [plan('2026-11-01')],
      suspensions: [],
      lastCompletedDay: null,
      ...overrides,
    },
    NOW,
  );

describe('inactiveDays', () => {
  it('reaches the alert on the seventh day, not on the sixth', () => {
    expect(days({ lastCompletedDay: '2026-12-13' })).toBe(INACTIVE_AFTER_DAYS);
    expect(days({ lastCompletedDay: '2026-12-14' })).toBeLessThan(
      INACTIVE_AFTER_DAYS,
    );
  });

  it('turns the day at midnight in Brasília', () => {
    const activatedAt = new Date('2026-12-14T02:59:00Z');
    const history = { activatedAt, changes: [] };

    expect(days(history)).toBe(7);
    expect(
      days({ ...history, activatedAt: new Date('2026-12-14T03:00:00Z') }),
    ).toBe(6);
  });

  it('counts someone who never trained from the plan', () => {
    expect(days({ changes: [plan('2026-12-10')] })).toBe(10);
  });

  it.each([
    ['activated', { activatedAt: at('2026-12-18') }],
    ['reactivated', { suspensions: [{ endedAt: at('2026-12-18') }] }],
    [
      'given a plan again',
      {
        changes: [
          plan('2026-11-01'),
          plan('2026-12-01', null),
          plan('2026-12-18'),
        ],
      },
    ],
  ])('starts over when just %s, whatever came before', (_, history) => {
    expect(days({ lastCompletedDay: '2026-11-20', ...history })).toBe(2);
  });

  it('does not start over when a plan is swapped or a suspension is open', () => {
    expect(
      days({
        changes: [plan('2026-12-18', 4), plan('2026-12-01')],
        suspensions: [{ endedAt: null }],
      }),
    ).toBe(19);
  });
});
