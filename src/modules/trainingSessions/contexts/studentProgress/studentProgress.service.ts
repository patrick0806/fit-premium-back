import { Injectable } from '@nestjs/common';
import { StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import type { ProgressQuery } from '../progress/progress.schema';
import { ProgressService } from '../progress/progress.service';

/** For the personal: any student of the organization, whatever the status. */
@Injectable()
export class StudentProgressService {
  constructor(
    private readonly students: StudentsRepository,
    private readonly progress: ProgressService,
  ) {}

  async execute(
    organizationId: string,
    studentId: string,
    query: ProgressQuery,
  ) {
    if (!(await this.students.findById(organizationId, studentId))) {
      throw studentNotFound();
    }
    return this.progress.execute({ organizationId, id: studentId }, query);
  }
}
