import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import type {
  ListTemplatesDto,
  ListTemplatesResponseDto,
} from './list.schema';

@Injectable()
export class ListTemplatesService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  async execute(
    organizationId: string,
    query: ListTemplatesDto,
  ): Promise<ListTemplatesResponseDto> {
    const { rows, total } = await this.plansRepository.listTemplates(
      organizationId,
      { ...query, search: query.search || undefined },
    );
    return {
      page: query.page,
      pageSize: query.pageSize,
      totalElements: total,
      totalPages: Math.ceil(total / query.pageSize),
      content: rows.map((row) => ({
        id: row.id,
        name: row.name,
        updatedAt: row.updatedAt.toISOString(),
        workoutCount: row.workoutCount,
        exerciseCount: row.exerciseCount,
      })),
    };
  }
}
