import { Injectable } from '@nestjs/common';
import { StudentsRepository } from '@shared/repository';
import type { NewStudent } from '@shared/repository/students.repository';
import { studentEmailTaken, studentPhoneTaken } from '@shared/students/errors';
import { studentLimitReached } from '@shared/subscriptions/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { normalizeEmail } from '@shared/validation/email.schema';
import { InviteDeliveryService } from '../invite/inviteDelivery.service';

@Injectable()
export class RegisterStudentService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly access: SubscriptionAccessService,
    private readonly inviteDelivery: InviteDeliveryService,
  ) {}

  /**
   * The student starts pending and takes no seat, but needs one to be free,
   * unless registered only for the anamnesis.
   * The invite goes after the commit: a mail failure does not undo the record.
   */
  async execute(
    organizationId: string,
    data: NewStudent,
    { forAnamnesis = false } = {},
  ) {
    const student = await this.studentsRepository.withSeatLock(
      organizationId,
      async (seats) => {
        this.access.assertAllowed(seats.subscription);
        if (
          !forAnamnesis &&
          !hasFreeSeat(seats.studentLimit, seats.activeStudents)
        ) {
          throw studentLimitReached();
        }
        const saved = await seats.insertPending({
          name: data.name,
          email: normalizeEmail(data.email),
          phoneNumber: data.phoneNumber,
        });
        if (saved === 'email') {
          throw studentEmailTaken();
        }
        if (saved === 'phone') {
          throw studentPhoneTaken();
        }
        return saved;
      },
    );
    // The anamnesis goes from the profile, by the WhatsApp of the personal.
    if (forAnamnesis) {
      return { id: student.id, inviteSent: undefined };
    }
    const delivery = await this.inviteDelivery.sendByEmail(
      organizationId,
      student,
    );
    return { id: student.id, inviteSent: delivery === 'sent' };
  }
}
