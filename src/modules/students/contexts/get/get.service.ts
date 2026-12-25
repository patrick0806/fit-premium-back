import { Injectable } from '@nestjs/common';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import { toDetail, type StudentDetailDto } from '../studentView';

@Injectable()
export class GetStudentService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly studentLinksRepository: StudentLinksRepository,
  ) {}

  async execute(
    organizationId: string,
    studentId: string,
  ): Promise<StudentDetailDto> {
    const student = await this.studentsRepository.findById(
      organizationId,
      studentId,
    );
    if (!student) {
      throw studentNotFound();
    }
    const links = await this.studentLinksRepository.findByStudents([studentId]);
    return toDetail(student, links);
  }
}
