import { Injectable } from '@nestjs/common';
import { StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import { studentLimitReached } from '@shared/subscriptions/errors';
import {
  studentNotFound,
  studentStatusConflict,
} from '@shared/students/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

/** Suspended to active, with a seat free. An active student stays as is. */
@Injectable()
export class ReactivateStudentService {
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
        if (student.status === StudentStatus.ACTIVE) {
          return student;
        }
        if (student.status !== StudentStatus.SUSPENDED) {
          throw studentStatusConflict();
        }
        this.access.assertAllowed(seats.subscription);
        if (!hasFreeSeat(seats.studentLimit, seats.activeStudents)) {
          throw studentLimitReached();
        }
        return seats.activate(studentId);
      },
    );
  }
}
