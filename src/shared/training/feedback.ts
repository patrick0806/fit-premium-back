import { TrainingSessionStatus } from '@config/database/schema';

/**
 * Asked at the end of the workout only; forgotten, it waits for the next one.
 * The margin covers who is still on that screen or lost the connection.
 */
const WINDOW_MS = 60 * 60 * 1000;

export function feedbackOpen(
  session: { status: TrainingSessionStatus; completedAt: Date | null },
  now: Date,
): boolean {
  return (
    session.status === TrainingSessionStatus.COMPLETED &&
    session.completedAt != null &&
    now.getTime() - session.completedAt.getTime() <= WINDOW_MS
  );
}
