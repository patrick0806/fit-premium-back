import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { DataDeletionMailer } from '@shared/mail/dataDeletion.mailer';
import {
  DataDeletionRepository,
  DataExportRepository,
  StudentsRepository,
} from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { studentNotFound } from '@shared/students/errors';
import { passwordIncorrect } from '@shared/validation/accountErrors';

/** What the student asks about their own data, in one organization only. */
@Injectable()
export class StudentSelfDeletionService {
  constructor(
    private readonly students: StudentsRepository,
    private readonly requests: DataDeletionRepository,
    private readonly exports: DataExportRepository,
    private readonly studentArea: StudentAreaService,
    private readonly passwordHasher: PasswordHasher,
    private readonly mailer: DataDeletionMailer,
  ) {}

  /** Immediate and permanent. */
  async delete(
    { id, organizationId }: StudentPrincipal,
    password: string,
  ): Promise<void> {
    const student = await this.confirmPassword(organizationId, id, password);
    // Read before: afterwards there is nothing to read it from.
    const owners = await this.requests.ownerEmails(organizationId);
    const { brandName } = await this.studentArea.of(organizationId);
    const removed = await this.students.delete(organizationId, id, {
      askedByStudent: true,
    });
    if (!removed) {
      throw studentNotFound();
    }
    await this.mailer.studentDeleted(student.email, brandName);
    await this.mailer.studentLeft(owners, student.name);
  }

  /** Without the note the personal wrote about the student. */
  async export({ id, organizationId }: StudentPrincipal, password: string) {
    await this.confirmPassword(organizationId, id, password);
    const data = await this.exports.student(id);
    if (!data) {
      throw studentNotFound();
    }
    const { internalNoteOfTheCoach: _note, ...own } = data;
    return { generatedAt: new Date(), id, ...own };
  }

  private async confirmPassword(
    organizationId: string,
    id: string,
    password: string,
  ) {
    const student = await this.students.findById(organizationId, id);
    if (!student) {
      throw studentNotFound();
    }
    if (
      !student.password ||
      !(await this.passwordHasher.verify(password, student.password))
    ) {
      throw passwordIncorrect();
    }
    return student;
  }
}
