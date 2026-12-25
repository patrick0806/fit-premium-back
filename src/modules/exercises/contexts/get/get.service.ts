import { Injectable } from '@nestjs/common';
import { exerciseNotFound } from '@shared/exercises/errors';
import {
  ExerciseMediaRepository,
  ExercisesRepository,
} from '@shared/repository';
import type { ExerciseDetail } from '../exercise.schema';
import { summaryBase } from '../exerciseView';
import { MediaUrlService } from '../media/url/url.service';

@Injectable()
export class GetExerciseService {
  constructor(
    private readonly exercisesRepository: ExercisesRepository,
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly mediaUrlService: MediaUrlService,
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
      media: media ? await this.mediaUrlService.sign(media) : null,
    };
  }
}
