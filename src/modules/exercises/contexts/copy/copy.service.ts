import { Injectable } from '@nestjs/common';
import {
  exerciseNotFound,
  exerciseNotGlobal,
  mediaNotFound,
} from '@shared/exercises/errors';
import { ExercisesRepository } from '@shared/repository';

@Injectable()
export class CopyExerciseService {
  constructor(private readonly exercisesRepository: ExercisesRepository) {}

  /** The copy shares the file, which never changes, and nothing else. */
  async execute(organizationId: string, exerciseId: string) {
    const original = await this.exercisesRepository.findVisible(
      organizationId,
      exerciseId,
    );
    if (!original) throw exerciseNotFound();
    if (original.organizationId !== null) throw exerciseNotGlobal();
    const copy = await this.exercisesRepository.create(organizationId, {
      name: original.name,
      muscleGroup: original.muscleGroup,
      category: original.category,
      instructions: original.instructions,
      videoUrl: original.videoUrl,
      mediaId: original.mediaId,
    });
    if (copy === 'media_missing') throw mediaNotFound();
    return { id: copy.id };
  }
}
