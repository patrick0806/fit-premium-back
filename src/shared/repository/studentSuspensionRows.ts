import { and, eq, isNull } from 'drizzle-orm';
import { studentSuspensions } from '@config/database/schema';
import type { Transaction } from './trainingPlanRows';

// Both run after the row of the student is locked by its own update, which
// orders a suspension and a reactivation; the instant is read here, after it.

export const openSuspension = (
  tx: Transaction,
  organizationId: string,
  studentId: string,
) =>
  tx
    .insert(studentSuspensions)
    .values({ organizationId, studentId, startedAt: new Date() });

/** A first activation has no period to close. */
export const closeSuspension = (
  tx: Transaction,
  organizationId: string,
  studentId: string,
) =>
  tx
    .update(studentSuspensions)
    .set({ endedAt: new Date() })
    .where(
      and(
        eq(studentSuspensions.organizationId, organizationId),
        eq(studentSuspensions.studentId, studentId),
        isNull(studentSuspensions.endedAt),
      ),
    );
