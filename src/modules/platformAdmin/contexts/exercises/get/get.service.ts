import { Injectable } from '@nestjs/common';
import { exerciseNotFound } from '@shared/exercises/errors';
import type { ExerciseDetail } from '@shared/exercises/exercise.schema';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { summaryBase } from '@shared/exercises/view';
import {
  CatalogExercisesRepository,
  ExerciseMediaRepository,
} from '@shared/repository';

@Injectable()
export class GetCatalogExerciseService {
  constructor(
    private readonly catalog: CatalogExercisesRepository,
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(exerciseId: string): Promise<ExerciseDetail> {
    const exercise = await this.catalog.find(exerciseId);
    if (!exercise) throw exerciseNotFound();
    const media = exercise.mediaId
      ? await this.mediaRepository.findPlatform(exercise.mediaId)
      : null;
    return {
      ...summaryBase(exercise),
      instructions: exercise.instructions,
      videoUrl: exercise.videoUrl,
      media: media ? await this.signer.sign(media) : null,
    };
  }
}
