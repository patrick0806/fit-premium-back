import { Injectable, Logger } from '@nestjs/common';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import { StudentMailer } from '@shared/mail/student.mailer';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import { StudentAreaService } from '@shared/students/studentArea.service';

const RESET_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class StudentPasswordForgotService {
  private readonly logger = new Logger(StudentPasswordForgotService.name);

  constructor(
    private readonly studentAccess: StudentAccessService,
    private readonly studentsRepository: StudentsRepository,
    private readonly studentLinksRepository: StudentLinksRepository,
    private readonly studentAreaService: StudentAreaService,
    private readonly studentMailer: StudentMailer,
  ) {}

  /**
   * Called without waiting: the answer is sent before the account is looked
   * up, so it is the same whether it exists or not. Never rejects.
   */
  async execute(
    accessCode: string,
    email: string,
    now: Date = new Date(),
  ): Promise<void> {
    try {
      const organization = await this.studentAccess.findOpen(accessCode);
      if (!organization) {
        return;
      }
      const student = await this.studentsRepository.findByLogin(
        organization.id,
        email,
      );
      if (student?.status !== StudentStatus.ACTIVE) {
        return;
      }
      const area = await this.studentAreaService.of(organization.id);
      const token = await this.studentLinksRepository.issue({
        studentId: student.id,
        purpose: StudentLinkPurpose.PASSWORD_RESET,
        email: student.email,
        createdAt: now,
        expiresAt: new Date(now.getTime() + RESET_TTL_MS),
      });
      await this.studentMailer.sendPasswordReset(student.email, {
        brandName: area.brandName,
        url: area.link('redefinir-senha', token),
      });
    } catch {
      this.logger.warn('A student password reset could not be sent');
    }
  }
}
