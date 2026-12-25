import { Injectable } from '@nestjs/common';
import { StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import {
  studentNotFound,
  studentStatusConflict,
} from '@shared/subscriptions/errors';

/** Active to suspended, freeing the seat. A suspended student stays as is. */
@Injectable()
export class SuspendStudentService {
  constructor(private readonly studentsRepository: StudentsRepository) {}

  /** Sessions end too, so the block is immediate on every device. */
  async execute(organizationId: string, studentId: string) {
    const student = await this.suspend(organizationId, studentId);
    await this.studentsRepository.revokeSessions(studentId);
    return student;
  }

  private async suspend(organizationId: string, studentId: string) {
    const suspended = await this.studentsRepository.suspendActive(
      organizationId,
      studentId,
    );
    if (suspended) {
      return suspended;
    }
    const student = await this.studentsRepository.findById(
      organizationId,
      studentId,
    );
    if (!student) {
      throw studentNotFound();
    }
    if (student.status !== StudentStatus.SUSPENDED) {
      throw studentStatusConflict();
    }
    return student;
  }
}
