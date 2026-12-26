import { Injectable } from '@nestjs/common';
import { ExercisesRepository } from '@shared/repository';
import { summaryBase } from '@shared/exercises/view';
import type {
  ListExercisesDto,
  ListExercisesResponseDto,
} from '@shared/exercises/list.schema';

@Injectable()
export class ListExercisesService {
  constructor(private readonly exercisesRepository: ExercisesRepository) {}

  async execute(
    organizationId: string,
    query: ListExercisesDto,
  ): Promise<ListExercisesResponseDto> {
    const { rows, total } = await this.exercisesRepository.list(
      organizationId,
      { ...query, search: query.search || undefined },
    );
    return {
      page: query.page,
      pageSize: query.pageSize,
      totalElements: total,
      totalPages: Math.ceil(total / query.pageSize),
      content: rows.map((exercise) => ({
        ...summaryBase(exercise),
        hasMedia: Boolean(exercise.mediaId || exercise.videoUrl),
      })),
    };
  }
}
