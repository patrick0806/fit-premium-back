import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import {
  expectedSevenths,
  type FrequencyChange,
  type Suspension,
} from './monthlyFrequency';
import { sessionDay } from './sessionDay';

const iso = (date: Date) => format(date, 'yyyy-MM-dd');
const mondayOf = (day: string) =>
  startOfWeek(parseISO(day), { weekStartsOn: 1 });

/**
 * Weeks in a row, Monday to Sunday, with at least the planned sessions done.
 * A week with nothing expected neither counts nor breaks; the current one
 * counts once met and does not break while it is running.
 */
export function weeklyStreak(input: {
  activationDay: string;
  today: string;
  changes: FrequencyChange[];
  suspensions: Suspension[];
  /** One entry per completed session. */
  completedDays: string[];
}) {
  const { activationDay, today, changes, suspensions, completedDays } = input;
  const thisMonday = iso(mondayOf(today));
  const doneIn = new Map<string, number>();
  for (const day of completedDays) {
    const week = iso(mondayOf(day));
    doneIn.set(week, (doneIn.get(week) ?? 0) + 1);
  }

  const sevenths = (from: string, until: string) =>
    from <= until ? expectedSevenths({ from, until }, changes, suspensions) : 0;

  let current = 0;
  let best = 0;
  for (
    let monday = mondayOf(activationDay);
    iso(monday) <= thisMonday;
    monday = addDays(monday, 7)
  ) {
    const week = iso(monday);
    const sunday = iso(addDays(monday, 6));
    // Proportional in the first week, as in the month of activation.
    const expected = sevenths(
      week > activationDay ? week : activationDay,
      sunday,
    );
    if (!expected) continue;
    if ((doneIn.get(week) ?? 0) * 7 >= expected) {
      best = Math.max(best, ++current);
    } else if (week !== thisMonday) {
      current = 0;
    }
  }

  // The plan of today carries on over the days still to come.
  const planned = sevenths(
    thisMonday > activationDay ? thisMonday : activationDay,
    iso(addDays(mondayOf(today), 6)),
  );
  const target = Math.ceil(planned / 7);
  const inForce = changes
    .filter((change) => sessionDay(change.effectiveFrom) <= today)
    .sort((a, b) => a.effectiveFrom.getTime() - b.effectiveFrom.getTime())
    .at(-1)?.weeklyFrequency;
  return {
    current,
    best,
    week: {
      done: doneIn.get(thisMonday) ?? 0,
      planned: target,
      /** The target is below the frequency in force: only part of the week counts. */
      partial: target < (inForce ?? 0),
      days: Array.from({ length: 7 }, (_, index) => {
        const day = iso(addDays(mondayOf(today), index));
        return { day, completed: completedDays.includes(day) };
      }),
    },
  };
}
