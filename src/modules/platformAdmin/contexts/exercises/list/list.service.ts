import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { previewOf } from '@shared/exercises/preview';
import type { ListExercisesResponseDto } from '@shared/exercises/list.schema';
import { summaryBase } from '@shared/exercises/view';
import { CatalogExercisesRepository } from '@shared/repository';
import type { ListCatalogDto } from '../exercises.schema';

@Injectable()
export class ListCatalogService {
  constructor(
    private readonly catalog: CatalogExercisesRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(query: ListCatalogDto): Promise<ListExercisesResponseDto> {
    const { rows, total, media } = await this.catalog.list({
      ...query,
      search: query.search || undefined,
    });
    const previews = await this.signer.previews(media);
    return {
      page: query.page,
      pageSize: query.pageSize,
      totalElements: total,
      totalPages: Math.ceil(total / query.pageSize),
      content: rows.map((exercise) => ({
        ...summaryBase(exercise),
        hasMedia: Boolean(exercise.mediaId || exercise.videoUrl),
        ...previewOf(previews, exercise.mediaId),
      })),
    };
  }
}
