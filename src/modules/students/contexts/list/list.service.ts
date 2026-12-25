import { Injectable } from '@nestjs/common';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { toSummary } from '../studentView';
import type { ListStudentsDto, ListStudentsResponseDto } from './list.schema';

@Injectable()
export class ListStudentsService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly studentLinksRepository: StudentLinksRepository,
  ) {}

  async execute(
    organizationId: string,
    query: ListStudentsDto,
  ): Promise<ListStudentsResponseDto> {
    const [{ rows, total }, totals] = await Promise.all([
      this.studentsRepository.list(organizationId, {
        search: query.search || undefined,
        status: query.status,
        sort: query.sort,
        page: query.page,
        pageSize: query.pageSize,
      }),
      this.studentsRepository.totalsByStatus(organizationId),
    ]);
    const links = rows.length
      ? await this.studentLinksRepository.findByStudents(
          rows.map((student) => student.id),
        )
      : [];
    return {
      page: query.page,
      pageSize: query.pageSize,
      totalElements: total,
      totalPages: Math.ceil(total / query.pageSize),
      content: rows.map((student) => toSummary(student, links)),
      totals,
    };
  }
}
