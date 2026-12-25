import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { TrainingSessionStatus } from '@config/database/schema';

export const SESSION_TIME_ZONE = 'America/Sao_Paulo';

/** `YYYY-MM-DD` in Brasília, whatever the time zone of the process. */
export const sessionDay = (instant: Date): string =>
  format(new TZDate(instant.getTime(), SESSION_TIME_ZONE), 'yyyy-MM-dd');

/** A session still open after its day is over is incomplete. */
export function sessionStatus(
  session: { status: TrainingSessionStatus; day: string },
  now: Date,
): TrainingSessionStatus {
  return session.status === TrainingSessionStatus.IN_PROGRESS &&
    session.day < sessionDay(now)
    ? TrainingSessionStatus.INCOMPLETE
    : session.status;
}
