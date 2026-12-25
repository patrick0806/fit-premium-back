import { Injectable } from '@nestjs/common';
import {
  StudentsRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import { toSessionPage, type HistoryQuery } from '../sessionView';

/** For the personal: any student of the organization, whatever the status. */
@Injectable()
export class StudentSessionHistoryService {
  constructor(
    private readonly students: StudentsRepository,
    private readonly sessions: TrainingSessionsRepository,
  ) {}

  async execute(
    organizationId: string,
    studentId: string,
    query: HistoryQuery,
  ) {
    if (!(await this.students.findById(organizationId, studentId))) {
      throw studentNotFound();
    }
    return toSessionPage(
      query,
      await this.sessions.list(organizationId, studentId, query),
    );
  }
}
