import { Injectable } from '@nestjs/common';
import { exerciseNotFound } from '@shared/exercises/errors';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import {
  ExerciseMediaRepository,
  ExercisesRepository,
} from '@shared/repository';
import type { ExerciseDetail } from '@shared/exercises/exercise.schema';
import { summaryBase } from '@shared/exercises/view';

@Injectable()
export class GetExerciseService {
  constructor(
    private readonly exercisesRepository: ExercisesRepository,
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(
    organizationId: string,
    exerciseId: string,
  ): Promise<ExerciseDetail> {
    const exercise = await this.exercisesRepository.findVisible(
      organizationId,
      exerciseId,
    );
    if (!exercise) throw exerciseNotFound();
    const media = exercise.mediaId
      ? await this.mediaRepository.findVisible(organizationId, exercise.mediaId)
      : null;
    return {
      ...summaryBase(exercise),
      instructions: exercise.instructions,
      videoUrl: exercise.videoUrl,
      media: media ? await this.signer.sign(media) : null,
    };
  }
}
