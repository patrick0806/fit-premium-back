import { Injectable } from '@nestjs/common';
import { StudentsRepository } from '@shared/repository';
import type { NewStudent } from '@shared/repository/students.repository';
import {
  studentEmailTaken,
  studentLimitReached,
} from '@shared/subscriptions/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { normalizeEmail } from '@shared/validation/email.schema';

/** Without a route until the students change, which validates the input. */
@Injectable()
export class RegisterStudentService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  /** The student starts pending and takes no seat, but needs one to be free. */
  execute(organizationId: string, student: NewStudent) {
    return this.studentsRepository.withSeatLock(
      organizationId,
      async (seats) => {
        this.access.assertAllowed(seats.subscription);
        if (!hasFreeSeat(seats.subscription.plan, seats.activeStudents)) {
          throw studentLimitReached();
        }
        const saved = await seats.insertPending({
          ...student,
          email: normalizeEmail(student.email),
        });
        if (!saved) {
          throw studentEmailTaken();
        }
        return saved;
      },
    );
  }
}
