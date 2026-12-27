import { Injectable } from '@nestjs/common';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import { ANAMNESIS_VERSION } from '@shared/constants/legal';
import {
  AnamnesesRepository,
  StudentLinksRepository,
  StudentsRepository,
} from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import {
  studentNotFound,
  studentPhoneRequired,
  studentStatusConflict,
} from '@shared/students/errors';

export const ANAMNESIS_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

/** Asks for the anamnesis. Needs no seat and sends nothing from here. */
@Injectable()
export class RequestAnamnesisService {
  constructor(
    private readonly anamneses: AnamnesesRepository,
    private readonly students: StudentsRepository,
    private readonly links: StudentLinksRepository,
    private readonly area: StudentAreaService,
  ) {}

  async execute(
    organizationId: string,
    studentId: string,
    now: Date = new Date(),
  ) {
    const student = await this.students.findById(organizationId, studentId);
    if (!student) throw studentNotFound();
    if (student.status === StudentStatus.SUSPENDED) {
      throw studentStatusConflict();
    }
    if (!student.phoneNumber) throw studentPhoneRequired();
    const area = await this.area.of(organizationId);
    await this.anamneses.request(
      organizationId,
      studentId,
      ANAMNESIS_VERSION,
      now,
    );
    let url = `${area.address}/anamnese`;
    let validity = '';
    // Without a password yet, the link is the way to create one.
    if (student.status === StudentStatus.PENDING) {
      const token = await this.links.issue({
        studentId,
        purpose: StudentLinkPurpose.ANAMNESIS_INVITE,
        email: student.email,
        createdAt: now,
        expiresAt: new Date(now.getTime() + ANAMNESIS_INVITE_TTL_MS),
      });
      url = area.link('convite', token);
      validity = ', que vale por 24 horas';
    }
    const [firstName] = student.name.split(' ');
    return {
      phoneNumber: student.phoneNumber,
      message: `Olá, ${firstName}! ${area.brandName} pediu que você responda um questionário antes de montar o seu treino. Acesse por este link${validity}: ${url}`,
    };
  }
}
