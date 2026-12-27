import { Injectable } from '@nestjs/common';
import { AnamnesesRepository, StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/students/errors';
import { toRecords } from '../../anamnesisView';

@Injectable()
export class ListAnamnesesService {
  constructor(
    private readonly anamneses: AnamnesesRepository,
    private readonly students: StudentsRepository,
  ) {}

  async execute(organizationId: string, studentId: string) {
    const student = await this.students.findById(organizationId, studentId);
    if (!student) throw studentNotFound();
    return toRecords(await this.anamneses.list(organizationId, studentId));
  }
}
