import { Injectable } from '@nestjs/common';
import { StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import {
  inviteTooSoon,
  studentNotFound,
  studentStatusConflict,
} from '@shared/subscriptions/errors';
import { InviteDeliveryService } from './inviteDelivery.service';

@Injectable()
export class ResendInviteService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly inviteDelivery: InviteDeliveryService,
  ) {}

  /** Needs no free seat: only the activation takes one. */
  async execute(organizationId: string, studentId: string) {
    const student = await this.studentsRepository.findById(
      organizationId,
      studentId,
    );
    if (!student) {
      throw studentNotFound();
    }
    if (student.status !== StudentStatus.PENDING) {
      throw studentStatusConflict();
    }
    const delivery = await this.inviteDelivery.sendByEmail(
      organizationId,
      student,
    );
    if (delivery === 'too_soon') {
      throw inviteTooSoon();
    }
    return { inviteSent: delivery === 'sent' };
  }
}
