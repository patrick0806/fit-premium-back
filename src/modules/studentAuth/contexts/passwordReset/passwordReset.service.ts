import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import { accessUnavailable, linkInvalid } from '@shared/subscriptions/errors';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

@Injectable()
export class StudentPasswordResetService {
  constructor(
    private readonly studentAccess: StudentAccessService,
    private readonly studentLinksRepository: StudentLinksRepository,
    private readonly studentsRepository: StudentsRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly access: SubscriptionAccessService,
  ) {}

  /** A new password ends every session of the student. */
  async execute(
    accessCode: string,
    token: string,
    password: string,
    now: Date = new Date(),
  ): Promise<void> {
    const organization = await this.studentAccess.find(accessCode);
    const link = await this.studentLinksRepository.findByToken(token);
    const student =
      organization &&
      link?.purpose === StudentLinkPurpose.PASSWORD_RESET &&
      link.expiresAt > now
        ? await this.studentsRepository.findById(
            organization.id,
            link.studentId,
          )
        : null;
    if (
      student?.status !== StudentStatus.ACTIVE ||
      student.email !== link.email
    ) {
      throw linkInvalid();
    }
    // The link is kept while the organization is blocked.
    if (await this.access.isOrganizationBlocked(organization.id, now)) {
      throw accessUnavailable();
    }
    const hash = await this.passwordHasher.hash(password);
    if (!(await this.studentLinksRepository.consume(token))) {
      throw linkInvalid();
    }
    await this.studentsRepository.updatePassword(
      organization.id,
      student.id,
      hash,
    );
    await this.studentsRepository.revokeSessions(student.id);
  }
}
