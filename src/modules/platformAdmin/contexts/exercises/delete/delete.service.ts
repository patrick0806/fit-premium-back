import { Injectable } from '@nestjs/common';
import { exerciseNotFound } from '@shared/exercises/errors';
import { CatalogExercisesRepository } from '@shared/repository';
import { snapshot } from '../view';

@Injectable()
export class DeleteCatalogExerciseService {
  constructor(private readonly catalog: CatalogExercisesRepository) {}

  execute(exerciseId: string, actorUserId: string) {
    return this.catalog.withLock(async (writer) => {
      const current = await writer.find(exerciseId);
      if (!current) throw exerciseNotFound();
      await writer.remove(current);
      await writer.audit({
        actorUserId,
        actorOrigin: 'admin',
        action: 'catalog.exercise_removed',
        before: snapshot(current),
      });
    });
  }
}
