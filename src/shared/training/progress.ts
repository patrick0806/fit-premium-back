import { format, parseISO, subDays } from 'date-fns';

export interface DoneSetRow {
  sessionId: string;
  day: string;
  exercise: string;
  loadKg: number | null;
  reps: number | null;
}

/** `null`: since the beginning. */
export type RangeDays = 30 | 90 | 180 | null;

const RECORDS = 5;
const before = (day: string, days: number) =>
  format(subDays(parseISO(day), days), 'yyyy-MM-dd');
const round = (value: number) => Math.round(value * 100) / 100;

/** Only what was informed: nothing is taken from what was prescribed. */
const volume = (rows: DoneSetRow[]) =>
  round(rows.reduce((total, r) => total + (r.loadKg ?? 0) * (r.reps ?? 0), 0));
const sessions = (rows: DoneSetRow[]) =>
  new Set(rows.map((row) => row.sessionId)).size;

function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  }
  return groups;
}

/** The heaviest set and, among equals, the one with more repetitions. */
const heaviest = (rows: DoneSetRow[]) =>
  rows.reduce((best, row) =>
    (row.loadKg ?? -1) > (best.loadKg ?? -1) ||
    (row.loadKg === best.loadKg && (row.reps ?? 0) > (best.reps ?? 0))
      ? row
      : best,
  );

/** One point per day of each exercise that had something informed. */
function evolution(rows: DoneSetRow[]) {
  const informed = rows.filter((r) => r.loadKg !== null || r.reps !== null);
  return [...groupBy(informed, (row) => row.exercise)]
    .map(([name, of]) => ({
      name,
      points: [...groupBy(of, (row) => row.day)].map(([day, sets]) => {
        const top = heaviest(sets);
        return { day, loadKg: top.loadKg, reps: top.reps };
      }),
    }))
    .sort((a, b) => b.points.at(-1)!.day.localeCompare(a.points.at(-1)!.day));
}

/** Heaviest load ever of each exercise, the heaviest first. */
function records(rows: DoneSetRow[]) {
  const loaded = rows.filter((row) => row.loadKg);
  return [...groupBy(loaded, (row) => row.exercise)]
    .map(([name, of]) => {
      const top = heaviest(of);
      const sets = of.filter((r) => r.sessionId === top.sessionId).length;
      return { name, day: top.day, loadKg: top.loadKg!, reps: top.reps, sets };
    })
    .sort((a, b) => b.loadKg - a.loadKg)
    .slice(0, RECORDS);
}

/** `rows` oldest first. Ranges end today and are compared with the one before. */
export function summarizeProgress(
  rows: DoneSetRow[],
  today: string,
  range: RangeDays,
) {
  const from = range && before(today, range - 1);
  const inRange = rows.filter((row) => !from || row.day >= from);
  const previous =
    from &&
    rows.filter((row) => row.day >= before(from, range) && row.day < from);
  return {
    totals: {
      completed: sessions(inRange),
      previousCompleted: previous ? sessions(previous) : null,
      volumeKg: volume(inRange),
      previousVolumeKg: previous ? volume(previous) : null,
    },
    exercises: evolution(inRange),
    records: records(rows),
    trainedDays: [...new Set(rows.map((row) => row.day))],
  };
}
