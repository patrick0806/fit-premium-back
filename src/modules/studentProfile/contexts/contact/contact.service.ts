import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { StudentLinkPurpose } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  passwordIncorrect,
  studentEmailTaken,
  studentNotFound,
  studentPhoneTaken,
} from '@shared/subscriptions/errors';

@Injectable()
export class StudentContactService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Email and phone are ways to sign in, so they ask the current password.
   * Neither is verified. Reset links to the previous email stop working.
   */
  async execute(
    { id, organizationId }: StudentPrincipal,
    changes: {
      email: string;
      phoneNumber: string | null;
      currentPassword: string;
    },
  ): Promise<void> {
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
    const saved = await this.studentsRepository.update(
      organizationId,
      id,
      { email: changes.email, phoneNumber: changes.phoneNumber },
      {
        removePurposes:
          changes.email === student.email
            ? []
            : [StudentLinkPurpose.PASSWORD_RESET],
      },
    );
    if (saved === 'email') {
      throw studentEmailTaken();
    }
    if (saved === 'phone') {
      throw studentPhoneTaken();
    }
  }
}
