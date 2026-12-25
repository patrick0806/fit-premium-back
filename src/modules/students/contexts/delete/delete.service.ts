import { Injectable } from '@nestjs/common';
import { StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';

/** Permanent: record, note, password, links and sessions. Frees the seat. */
@Injectable()
export class DeleteStudentService {
  constructor(private readonly studentsRepository: StudentsRepository) {}

  async execute(organizationId: string, studentId: string) {
    if (!(await this.studentsRepository.delete(organizationId, studentId))) {
      throw studentNotFound();
    }
  }
}
