import { StudentStatus, students } from '@config/database/schema';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { lockedSeats, oneOf } from './studentSeats';
import { lockSubscription, type Transaction } from './subscriptions.repository';

/**
 * Gives a seat to a student who only had the anamnesis; nothing to do for the
 * others. `false` without a free seat. Call before locking the student: every
 * seat operation locks the subscription first.
 */
export async function seatAnamnesisStudent(
  tx: Transaction,
  organizationId: string,
  studentId: string,
): Promise<boolean> {
  const waiting = async () => {
    const [student] = await tx
      .select({ status: students.status })
      .from(students)
      .where(oneOf(organizationId, studentId));
    return student?.status === StudentStatus.ANAMNESIS_ONLY;
  };
  if (!(await waiting())) return true;
  const locked = await lockSubscription(tx, organizationId);
  if (!(await waiting())) return true;
  if (!locked || !hasFreeSeat(locked.studentLimit, locked.activeStudents)) {
    return false;
  }
  await lockedSeats(locked, organizationId).activate(studentId);
  return true;
}
