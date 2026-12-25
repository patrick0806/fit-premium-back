import { Injectable } from '@nestjs/common';
import { StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import {
  studentLimitReached,
  studentNotFound,
  studentStatusConflict,
} from '@shared/subscriptions/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

/** Pending to active, with a seat free at this moment. Called by the invite
 * acceptance, a public route: the access policy is checked here. */
@Injectable()
export class ActivateStudentService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  execute(organizationId: string, studentId: string) {
    return this.studentsRepository.withSeatLock(
      organizationId,
      async (seats) => {
        const student = await seats.findStudent(studentId);
        if (!student) {
          throw studentNotFound();
        }
        if (student.status !== StudentStatus.PENDING) {
          throw studentStatusConflict();
        }
        this.access.assertAllowed(seats.subscription);
        if (!hasFreeSeat(seats.subscription.plan, seats.activeStudents)) {
          throw studentLimitReached();
        }
        return seats.activate(studentId);
      },
    );
  }
}
