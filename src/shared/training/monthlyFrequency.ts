import { getDaysInMonth } from 'date-fns';
import { sessionDay } from './sessionDay';

/** From `from` to `until`, both included, as `YYYY-MM-DD`. */
export interface Period {
  from: string;
  until: string;
}

export interface FrequencyChange {
  weeklyFrequency: number | null;
  effectiveFrom: Date;
}

export interface Suspension {
  startedAt: Date;
  endedAt: Date | null;
}

/**
 * The days of the month that count: from the activation on and, in the current
 * month, up to today. `null` for a month before the activation or still to come.
 */
export function monthPeriod(
  month: string,
  activationDay: string,
  today: string,
): Period | null {
  const [year, number] = month.split('-').map(Number);
  const last = `${month}-${getDaysInMonth(new Date(year, number - 1))}`;
  const first = `${month}-01`;
  const from = first > activationDay ? first : activationDay;
  const until = last < today ? last : today;
  return from <= until ? { from, until } : null;
}

const daysOf = ({ from, until }: Period) => {
  const month = from.slice(0, 7);
  const first = Number(from.slice(8));
  return Array.from(
    { length: Number(until.slice(8)) - first + 1 },
    (_, index) => `${month}-${String(first + index).padStart(2, '0')}`,
  );
};

/**
 * Sum of the weekly frequency of each day, that is, the expected sessions in
 * sevenths: an integer, so nothing is rounded along the way. On each day counts
 * what was in force at the end of it, in Brasília.
 */
function expectedSevenths(
  period: Period,
  changes: FrequencyChange[],
  suspensions: Suspension[],
): number {
  const history = [...changes]
    .sort((a, b) => a.effectiveFrom.getTime() - b.effectiveFrom.getTime())
    .map((change) => ({
      day: sessionDay(change.effectiveFrom),
      value: change.weeklyFrequency ?? 0,
    }));
  const suspended = suspensions.map(({ startedAt, endedAt }) => ({
    from: sessionDay(startedAt),
    until: endedAt && sessionDay(endedAt),
  }));
  return daysOf(period).reduce((total, day) => {
    const off = suspended.some(
      ({ from, until }) => from <= day && (!until || until > day),
    );
    return off
      ? total
      : total + (history.findLast((change) => change.day <= day)?.value ?? 0);
  }, 0);
}

/** `percent` has no ceiling and is `null` when nothing was expected. */
export function monthlyFrequency(input: {
  period: Period;
  changes: FrequencyChange[];
  suspensions: Suspension[];
  completed: number;
}) {
  const { period, changes, suspensions, completed } = input;
  const sevenths = expectedSevenths(period, changes, suspensions);
  return {
    completed,
    // Half up, once, here: both sides see the same numbers.
    expected: Math.round((sevenths * 10) / 7) / 10,
    percent: sevenths ? Math.round((completed * 700) / sevenths) : null,
  };
}
