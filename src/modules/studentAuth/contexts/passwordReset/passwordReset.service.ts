import { signsIn } from '@shared/students/signsIn';
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { StudentLinkPurpose } from '@config/database/schema';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import { accessUnavailable, linkInvalid } from '@shared/students/errors';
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
    slug: string,
    token: string,
    password: string,
    now: Date = new Date(),
  ): Promise<void> {
    const organization = await this.studentAccess.find(slug);
    const link = await this.studentLinksRepository.findByToken(token);
    if (
      !organization ||
      link?.purpose !== StudentLinkPurpose.PASSWORD_RESET ||
      link.expiresAt <= now
    ) {
      throw linkInvalid();
    }
    const student = await this.studentsRepository.findById(
      organization.id,
      link.studentId,
    );
    if (!student || !signsIn(student.status) || student.email !== link.email) {
      throw linkInvalid();
    }
    // The link is kept while the organization is blocked.
    if (await this.access.isOrganizationBlocked(organization.id)) {
      throw accessUnavailable();
    }
    const hash = await this.passwordHasher.hash(password);
    const changed = await this.studentsRepository.resetPassword(
      organization.id,
      student.id,
      token,
      hash,
    );
    if (!changed) {
      throw linkInvalid();
    }
  }
}
