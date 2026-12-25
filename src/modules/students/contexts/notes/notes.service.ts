import { Injectable } from '@nestjs/common';
import { StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';

@Injectable()
export class SaveStudentNotesService {
  constructor(private readonly studentsRepository: StudentsRepository) {}

  async execute(organizationId: string, studentId: string, notes: string) {
    const saved = await this.studentsRepository.update(
      organizationId,
      studentId,
      { notes: notes || null },
    );
    if (!saved) {
      throw studentNotFound();
    }
  }
}
