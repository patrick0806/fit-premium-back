import { Injectable } from '@nestjs/common';
import { exerciseNotFound, mediaNotFound } from '@shared/exercises/errors';
import type { ExerciseDto } from '@shared/exercises/exercise.schema';
import { CatalogExercisesRepository } from '@shared/repository';
import { snapshot } from '../view';

@Injectable()
export class UpdateCatalogExerciseService {
  constructor(private readonly catalog: CatalogExercisesRepository) {}

  /** From here on, no import overwrites it. Copies and plans do not change. */
  execute(exerciseId: string, data: ExerciseDto, actorUserId: string) {
    return this.catalog.withLock(async (writer) => {
      const current = await writer.find(exerciseId);
      if (!current) throw exerciseNotFound();
      if (!(await writer.holdMedia(data.mediaId))) throw mediaNotFound();
      await writer.update(exerciseId, { ...data, curatedAt: new Date() });
      await writer.audit({
        actorUserId,
        actorOrigin: 'admin',
        action: 'catalog.exercise_updated',
        before: snapshot(current),
        after: snapshot({ ...data, id: exerciseId }),
      });
    });
  }
}
