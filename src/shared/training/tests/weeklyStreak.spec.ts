import { describe, expect, it } from 'vitest';
import { weeklyStreak } from '../weeklyStreak';

const at = (day: string) => new Date(`${day}T15:00:00Z`);
/** 2026-11-02 is a Monday; two sessions a week. */
const run = (completedDays: string[], overrides = {}) =>
  weeklyStreak({
    activationDay: '2026-11-02',
    today: '2026-11-24',
    changes: [{ weeklyFrequency: 2, effectiveFrom: at('2026-11-02') }],
    suspensions: [],
    completedDays,
    ...overrides,
  });
const weeks = {
  first: ['2026-11-02', '2026-11-04'],
  second: ['2026-11-09', '2026-11-12'],
  third: ['2026-11-17', '2026-11-19'],
};

describe('weeklyStreak', () => {
  it('counts met weeks, not broken by the one still running', () => {
    const result = run([...weeks.first, ...weeks.second, ...weeks.third]);
    expect(result).toMatchObject({ current: 3, best: 3 });
    expect(result.week).toMatchObject({ done: 0, planned: 2 });
    expect(result.week.days[0]).toEqual({
      day: '2026-11-23',
      completed: false,
    });
  });

  it('counts the current week once met', () => {
    const result = run([...weeks.third, '2026-11-23', '2026-11-24']);
    expect(result.current).toBe(2);
  });

  it('starts over after a missed week, keeping the record', () => {
    const result = run([...weeks.first, ...weeks.second, '2026-11-17']);
    expect(result).toMatchObject({ current: 0, best: 2 });
  });

  it('skips a fully suspended week', () => {
    const result = run([...weeks.first, ...weeks.third], {
      suspensions: [{ startedAt: at('2026-11-09'), endedAt: at('2026-11-16') }],
    });
    expect(result.current).toBe(2);
  });

  it('is zero without a plan, expecting nothing', () => {
    const result = run(weeks.first, { changes: [] });
    expect(result).toMatchObject({ current: 0, best: 0 });
    expect(result.week.planned).toBe(0);
  });

  it('flags a week whose target is below the frequency in force', () => {
    expect(run(weeks.first).week.partial).toBe(false);
    const late = run([], { activationDay: '2026-11-28', today: '2026-11-28' });
    expect(late.week).toMatchObject({ planned: 1, partial: true });
  });

  it('expects only the days since the activation in the first week', () => {
    // Activated on Friday: 3 days of 2 a week expect 1 session.
    const result = run(['2026-11-07'], {
      activationDay: '2026-11-06',
      today: '2026-11-08',
    });
    expect(result.current).toBe(1);
  });
});
