import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { StudentLinkPurpose } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  passwordIncorrect,
  passwordUnchanged,
} from '@shared/validation/accountErrors';
import { studentNotFound } from '@shared/students/errors';
import type { ChangePasswordDto } from '@shared/validation/password.schema';

@Injectable()
export class ChangeStudentPasswordService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Of the account of this organization only. The reset links and every session
   * end with the change: the caller starts a new one for who asked.
   */
  async execute(
    { id, organizationId }: StudentPrincipal,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    const student = await this.studentsRepository.findById(organizationId, id);
    if (!student) {
      throw studentNotFound();
    }
    if (
      !(await this.passwordHasher.verify(currentPassword, student.password))
    ) {
      throw passwordIncorrect();
    }
    if (newPassword === currentPassword) {
      throw passwordUnchanged();
    }
    await this.studentsRepository.update(
      organizationId,
      id,
      { password: await this.passwordHasher.hash(newPassword) },
      {
        removePurposes: [StudentLinkPurpose.PASSWORD_RESET],
        endSessions: true,
      },
    );
  }
}
