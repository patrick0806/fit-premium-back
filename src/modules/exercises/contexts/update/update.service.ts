import { Injectable } from '@nestjs/common';
import { mediaNotFound } from '@shared/exercises/errors';
import { ExercisesRepository } from '@shared/repository';
import type { ExerciseDto } from '@shared/exercises/exercise.schema';
import { refuseWrite } from '../refuseWrite';

@Injectable()
export class UpdateExerciseService {
  constructor(private readonly exercisesRepository: ExercisesRepository) {}

  async execute(organizationId: string, exerciseId: string, data: ExerciseDto) {
    const saved = await this.exercisesRepository.updateOwn(
      organizationId,
      exerciseId,
      {
        name: data.name,
        muscleGroup: data.muscleGroup,
        category: data.category,
        instructions: data.instructions,
        videoUrl: data.videoUrl,
        mediaId: data.mediaId,
      },
    );
    if (saved === 'media_missing') throw mediaNotFound();
    if (!saved) {
      await refuseWrite(this.exercisesRepository, organizationId, exerciseId);
    }
  }
}
