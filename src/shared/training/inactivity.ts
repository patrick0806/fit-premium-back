import { differenceInCalendarDays, parseISO } from 'date-fns';
import { sessionDay } from './sessionDay';

/** Days without a completed session that call for the personal's attention. */
export const INACTIVE_AFTER_DAYS = 7;

export interface TrainingHistory {
  activatedAt: Date;
  /** When each weekly frequency started; `null` is when the plan was removed. */
  changes: { weeklyFrequency: number | null; effectiveFrom: Date }[];
  suspensions: { endedAt: Date | null }[];
  /** `YYYY-MM-DD` of the last completed session, in Brasília. */
  lastCompletedDay: string | null;
}

/** The start of the current period with a plan: swapping plans does not move it. */
function planSince(changes: TrainingHistory['changes']) {
  let since: Date | undefined;
  for (const change of [...changes].sort(
    (a, b) => a.effectiveFrom.getTime() - b.effectiveFrom.getTime(),
  )) {
    if (change.weeklyFrequency === null) since = undefined;
    else since ??= change.effectiveFrom;
  }
  return since;
}

/**
 * How long an active student with a plan has gone without completing a session,
 * in days of Brasília, counted from the latest moment they could have started:
 * the last session, the activation, the plan or the end of a suspension.
 */
export function inactiveDays(history: TrainingHistory, now: Date): number {
  const moments = [
    history.activatedAt,
    planSince(history.changes),
    ...history.suspensions.map((suspension) => suspension.endedAt),
  ];
  const days = moments
    .filter((moment) => moment !== undefined && moment !== null)
    .map(sessionDay);
  if (history.lastCompletedDay) days.push(history.lastCompletedDay);
  const reference = days.sort().at(-1)!;
  return differenceInCalendarDays(
    parseISO(sessionDay(now)),
    parseISO(reference),
  );
}
