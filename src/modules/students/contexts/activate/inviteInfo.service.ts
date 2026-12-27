import { Injectable } from '@nestjs/common';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import { linkInvalid } from '@shared/students/errors';

/** What the screen of an invite asks. The holder of the link is the student. */
@Injectable()
export class InviteInfoService {
  constructor(
    private readonly studentAccess: StudentAccessService,
    private readonly studentLinksRepository: StudentLinksRepository,
    private readonly studentsRepository: StudentsRepository,
  ) {}

  async execute(slug: string, token: string, now: Date = new Date()) {
    const organization = await this.studentAccess.find(slug);
    const link = await this.studentLinksRepository.findByToken(token);
    if (!organization || !link || link.expiresAt <= now) {
      throw linkInvalid();
    }
    // An access invite tells nothing about the student.
    if (link.purpose !== StudentLinkPurpose.ANAMNESIS_INVITE) {
      return { anamnesis: false };
    }
    const student = await this.studentsRepository.findById(
      organization.id,
      link.studentId,
    );
    if (
      student?.status !== StudentStatus.PENDING ||
      student.email !== link.email
    ) {
      throw linkInvalid();
    }
    return {
      anamnesis: true,
      email: student.email,
      phoneNumber: student.phoneNumber,
    };
  }
}
