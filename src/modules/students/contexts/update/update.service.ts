import { Injectable } from '@nestjs/common';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import {
  studentContactLocked,
  studentEmailTaken,
  studentNotFound,
  studentPhoneTaken,
} from '@shared/students/errors';
import { InviteDeliveryService } from '../invite/inviteDelivery.service';
import type { UpdateStudentDto } from './update.schema';

@Injectable()
export class UpdateStudentService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly inviteDelivery: InviteDeliveryService,
  ) {}

  /**
   * Email and phone are ways to sign in: after the activation only the student
   * changes them. A new email cancels the invites and sends another.
   */
  async execute(
    organizationId: string,
    studentId: string,
    changes: UpdateStudentDto,
  ): Promise<{ inviteSent?: boolean }> {
    const current = await this.studentsRepository.findById(
      organizationId,
      studentId,
    );
    if (!current) {
      throw studentNotFound();
    }
    const email =
      changes.email && changes.email !== current.email
        ? changes.email
        : undefined;
    const phoneChanged =
      changes.phoneNumber !== undefined &&
      changes.phoneNumber !== current.phoneNumber;
    const contactChanged = Boolean(email) || phoneChanged;
    if (contactChanged && current.status !== StudentStatus.PENDING) {
      throw studentContactLocked();
    }
    if (!contactChanged && !changes.name) {
      return {};
    }
    const removePurposes = [
      ...(email ? [StudentLinkPurpose.INVITE_EMAIL] : []),
      ...(email || phoneChanged ? [StudentLinkPurpose.INVITE_WHATSAPP] : []),
      ...(email || phoneChanged ? [StudentLinkPurpose.ANAMNESIS_INVITE] : []),
    ];
    const saved = await this.studentsRepository.update(
      organizationId,
      studentId,
      {
        ...(changes.name && { name: changes.name }),
        ...(email && { email }),
        ...(phoneChanged && { phoneNumber: changes.phoneNumber }),
      },
      { onlyPending: contactChanged, removePurposes },
    );
    if (saved === 'email') {
      throw studentEmailTaken();
    }
    if (saved === 'phone') {
      throw studentPhoneTaken();
    }
    if (!saved) {
      // Activated or deleted since it was read.
      throw contactChanged ? studentContactLocked() : studentNotFound();
    }
    if (!email) {
      return {};
    }
    const delivery = await this.inviteDelivery.sendByEmail(
      organizationId,
      saved,
    );
    return { inviteSent: delivery === 'sent' };
  }
}
