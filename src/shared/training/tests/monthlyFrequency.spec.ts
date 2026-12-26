import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  monthlyFrequency,
  monthPeriod,
  type FrequencyChange,
  type Suspension,
} from '../monthlyFrequency';

const at = (day: string, time = '12:00') => new Date(`${day}T${time}:00-03:00`);
const change = (
  day: string,
  weeklyFrequency: number | null,
  time?: string,
): FrequencyChange => ({ weeklyFrequency, effectiveFrom: at(day, time) });
const suspension = (from: string, until?: string): Suspension => ({
  startedAt: at(from),
  endedAt: until ? at(until) : null,
});

const run = ({
  month = '2026-11',
  activation = '2026-01-05',
  today = '2026-12-25',
  changes = [change('2026-01-05', 3)],
  suspensions = [] as Suspension[],
  completed = 0,
} = {}) =>
  monthlyFrequency({
    period: monthPeriod(month, activation, today)!,
    changes,
    suspensions,
    completed,
  });

describe('monthPeriod', () => {
  it.each([
    ['2026-11', '2026-01-05', '2026-11-01', '2026-11-30'],
    ['2026-12', '2026-01-05', '2026-12-01', '2026-12-25'],
    ['2026-11', '2026-11-21', '2026-11-21', '2026-11-30'],
    ['2026-02', '2025-01-05', '2026-02-01', '2026-02-28'],
    ['2028-02', '2025-01-05', '2028-02-01', '2028-02-29'],
  ])('of %s, activated on %s', (month, activation, from, until) => {
    const today = month.startsWith('2028') ? '2028-03-01' : '2026-12-25';

    expect(monthPeriod(month, activation, today)).toEqual({ from, until });
  });

  it.each(['2027-01', '2025-12'])('has no %s', (month) => {
    expect(monthPeriod(month, '2026-01-05', '2026-12-25')).toBeNull();
  });
});

describe('monthlyFrequency', () => {
  it.each([
    [12, 93],
    [15, 117],
    [0, 0],
    [30, 233],
  ])('compares %i sessions with a closed month', (completed, percent) => {
    expect(run({ completed })).toEqual({
      completed,
      expected: 12.9,
      percent,
    });
  });

  it('counts the current month up to today', () => {
    expect(
      run({ month: '2026-12', today: '2026-12-10', completed: 4 }),
    ).toEqual({ completed: 4, expected: 4.3, percent: 93 });
  });

  it('starts on the day of the activation', () => {
    expect(run({ activation: '2026-11-21' })).toMatchObject({ expected: 4.3 });
  });

  it('expects four weeks from February', () => {
    expect(run({ month: '2026-02', completed: 12 })).toMatchObject({
      expected: 12,
      percent: 100,
    });
  });

  it('keeps each frequency in its own days', () => {
    const changes = [change('2026-11-15', 4), change('2026-01-05', 3)];

    expect(run({ changes, completed: 15 })).toMatchObject({
      expected: 15.1,
      percent: 99,
    });
  });

  it('ignores what changed after the month', () => {
    const changes = [change('2026-01-05', 3), change('2026-12-01', 5)];

    expect(run({ changes })).toMatchObject({ expected: 12.9 });
  });

  it('uses the last of two changes of a day', () => {
    const changes = [
      change('2026-11-01', 4, '18:00'),
      change('2026-11-01', 5, '09:00'),
    ];

    // 30 days of 4.
    expect(run({ changes })).toMatchObject({ expected: 17.1 });
  });

  it('stops expecting once the plan is removed', () => {
    const changes = [change('2026-01-05', 3), change('2026-11-11', null)];

    expect(run({ changes, completed: 6 })).toEqual({
      completed: 6,
      expected: 4.3,
      percent: 140,
    });
  });

  it('leaves out the days that end suspended', () => {
    const suspensions = [suspension('2026-11-11', '2026-11-21')];

    expect(run({ suspensions, completed: 8 })).toEqual({
      completed: 8,
      expected: 8.6,
      percent: 93,
    });
  });

  it('counts a day suspended and reactivated', () => {
    const suspensions = [suspension('2026-11-11', '2026-11-11')];

    expect(run({ suspensions })).toMatchObject({ expected: 12.9 });
  });

  it('leaves out every day of an open suspension, today included', () => {
    const suspensions = [suspension('2026-12-11')];

    expect(run({ month: '2026-12', suspensions })).toMatchObject({
      expected: 4.3,
    });
  });

  it('rounds only what is shown', () => {
    // 90/7 expected: over 12.9 or 13 it would not be 93%.
    expect(run({ completed: 12 })).toMatchObject({ percent: 93 });
  });

  it.each([
    ['without a plan', []],
    ['with the plan removed before', [change('2026-10-01', null)]],
  ])('has no percentage %s', (_, changes) => {
    expect(run({ changes, completed: 2 })).toEqual({
      completed: 2,
      expected: 0,
      percent: null,
    });
  });
});

describe('days of Brasília, with the process elsewhere', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['UTC', 'Asia/Tokyo', 'America/Los_Angeles'])(
    'turns instants around midnight into the same days in %s',
    (zone) => {
      vi.stubEnv('TZ', zone);
      const only = (effectiveFrom: string) =>
        run({
          changes: [
            { weeklyFrequency: 7, effectiveFrom: new Date(effectiveFrom) },
          ],
        }).expected;

      // 23:59 of the last day of October, and of the last day of November.
      expect(only('2026-11-01T02:59:00Z')).toBe(30);
      expect(only('2026-12-01T02:59:00Z')).toBe(1);
      // Midnight of December: after the month.
      expect(only('2026-12-01T03:00:00Z')).toBe(0);
    },
  );
});
