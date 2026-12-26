import { Injectable } from '@nestjs/common';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import {
  studentNotFound,
  studentPhoneRequired,
  studentStatusConflict,
} from '@shared/subscriptions/errors';
import { INVITE_TTL_MS } from './inviteDelivery.service';

export interface WhatsappInvite {
  phoneNumber: string;
  /** Carries the link: never log it. */
  message: string;
}

@Injectable()
export class WhatsappInviteService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly studentAreaService: StudentAreaService,
    private readonly studentLinksRepository: StudentLinksRepository,
  ) {}

  /**
   * A link the personal sends from their own WhatsApp. It leaves the email one
   * working, and nothing is sent from here.
   */
  async execute(
    organizationId: string,
    studentId: string,
    now: Date = new Date(),
  ): Promise<WhatsappInvite> {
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
    if (!student.phoneNumber) {
      throw studentPhoneRequired();
    }
    const area = await this.studentAreaService.of(organizationId);
    const token = await this.studentLinksRepository.issue({
      studentId,
      purpose: StudentLinkPurpose.INVITE_WHATSAPP,
      email: student.email,
      createdAt: now,
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
    });
    const [firstName] = student.name.split(' ');
    return {
      phoneNumber: student.phoneNumber,
      message: `Olá, ${firstName}! ${area.brandName} convidou você para acessar sua área de aluno. Crie sua senha por este link, que vale por 24 horas: ${area.link('convite', token)}`,
    };
  }
}
