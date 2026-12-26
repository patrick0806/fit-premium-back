import { Injectable, Logger } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { StudentLinkPurpose } from '@config/database/schema';
import { StudentMailer } from '@shared/mail/student.mailer';
import { StudentsRepository } from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { passwordIncorrect } from '@shared/validation/accountErrors';
import {
  studentEmailTaken,
  studentNotFound,
  studentPhoneTaken,
} from '@shared/students/errors';

@Injectable()
export class StudentContactService {
  private readonly logger = new Logger(StudentContactService.name);

  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly studentAreaService: StudentAreaService,
    private readonly studentMailer: StudentMailer,
  ) {}

  /**
   * Email and phone are ways to sign in, so they ask the current password.
   * Neither is verified. Reset links to the previous email stop working. A
   * change ends every session: `true` tells the caller to start a new one.
   */
  async execute(
    { id, organizationId }: StudentPrincipal,
    changes: {
      email: string;
      phoneNumber: string | null;
      currentPassword: string;
    },
  ): Promise<boolean> {
    const student = await this.studentsRepository.findById(organizationId, id);
    if (!student) {
      throw studentNotFound();
    }
    const valid = await this.passwordHasher.verify(
      changes.currentPassword,
      student.password,
    );
    if (!valid) {
      throw passwordIncorrect();
    }
    const emailChanged = changes.email !== student.email;
    const phoneChanged = changes.phoneNumber !== student.phoneNumber;
    const changed = emailChanged || phoneChanged;
    const saved = await this.studentsRepository.update(
      organizationId,
      id,
      { email: changes.email, phoneNumber: changes.phoneNumber },
      {
        removePurposes: emailChanged ? [StudentLinkPurpose.PASSWORD_RESET] : [],
        endSessions: changed,
      },
    );
    if (saved === 'email') {
      throw studentEmailTaken();
    }
    if (saved === 'phone') {
      throw studentPhoneTaken();
    }
    if (changed) {
      await this.warn(organizationId, student.email, {
        emailChanged,
        phoneChanged,
      });
    }
    return changed;
  }

  /** To the previous address, in the brand of the personal. */
  private async warn(
    organizationId: string,
    previousEmail: string,
    changes: { emailChanged: boolean; phoneChanged: boolean },
  ) {
    try {
      const { brandName } = await this.studentAreaService.of(organizationId);
      await this.studentMailer.sendContactChanged(
        previousEmail,
        brandName,
        changes,
      );
    } catch {
      this.logger.warn('The notice of a contact change could not be sent');
    }
  }
}
