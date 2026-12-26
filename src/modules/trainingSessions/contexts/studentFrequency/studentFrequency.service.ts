import { Injectable } from '@nestjs/common';
import { StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import type { FrequencyQuery } from '../frequencyView';
import { MonthlyFrequencyService } from '../monthlyFrequency.service';

/** For the personal: any student of the organization, whatever the status. */
@Injectable()
export class StudentFrequencyService {
  constructor(
    private readonly students: StudentsRepository,
    private readonly frequency: MonthlyFrequencyService,
  ) {}

  async execute(
    organizationId: string,
    studentId: string,
    query: FrequencyQuery,
  ) {
    if (!(await this.students.findById(organizationId, studentId))) {
      throw studentNotFound();
    }
    return this.frequency.execute(organizationId, studentId, query);
  }
}
