import { Injectable } from '@nestjs/common';
import { mediaNotFound } from '@shared/exercises/errors';
import { ExercisesRepository } from '@shared/repository';
import type { ExerciseDto } from '@shared/exercises/exercise.schema';

@Injectable()
export class CreateExerciseService {
  constructor(private readonly exercisesRepository: ExercisesRepository) {}

  async execute(organizationId: string, data: ExerciseDto) {
    const saved = await this.exercisesRepository.create(organizationId, {
      name: data.name,
      muscleGroup: data.muscleGroup,
      category: data.category,
      instructions: data.instructions,
      videoUrl: data.videoUrl,
      mediaId: data.mediaId,
    });
    if (saved === 'media_missing') throw mediaNotFound();
    return { id: saved.id };
  }
}
