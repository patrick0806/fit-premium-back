import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { StudentStatus, type Student } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import {
  accessUnavailable,
  studentSuspended,
} from '@shared/subscriptions/errors';

@Injectable()
export class StudentSignInService {
  constructor(
    private readonly studentAccess: StudentAccessService,
    private readonly studentsRepository: StudentsRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Unknown value, wrong password and pending invite answer the same. A
   * suspension is told only to who knows the password.
   */
  async execute(
    accessCode: string,
    login: string,
    password: string,
  ): Promise<Student> {
    const organization = await this.studentAccess.findOpen(accessCode);
    if (!organization) {
      throw accessUnavailable();
    }
    const student = await this.studentsRepository.findByLogin(
      organization.id,
      login,
    );
    // A hash is always checked, so the time does not tell who has an account.
    const valid = await this.passwordHasher.verify(password, student?.password);
    if (!student || !valid || student.status === StudentStatus.PENDING) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (student.status === StudentStatus.SUSPENDED) {
      throw studentSuspended();
    }
    // A student with access always has a password.
    if (
      student.password &&
      this.passwordHasher.needsRehash(student.password)
    ) {
      await this.studentsRepository.updatePassword(
        organization.id,
        student.id,
        await this.passwordHasher.hash(password),
      );
    }
    return student;
  }
}
