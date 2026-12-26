import { Injectable } from '@nestjs/common';
import { catalogKeyFor } from '@shared/exercises/catalogKey';
import { mediaNotFound } from '@shared/exercises/errors';
import type { ExerciseDto } from '@shared/exercises/exercise.schema';
import { CatalogExercisesRepository } from '@shared/repository';
import { snapshot } from '../view';

@Injectable()
export class CreateCatalogExerciseService {
  constructor(private readonly catalog: CatalogExercisesRepository) {}

  execute(data: ExerciseDto, actorUserId: string) {
    return this.catalog.withLock(async (writer) => {
      if (!(await writer.holdMedia(data.mediaId))) throw mediaNotFound();
      const { exercises } = await writer.state();
      const key = catalogKeyFor(
        data.name,
        exercises.map((exercise) => exercise.catalogKey),
      );
      await writer.forgetRemoval(key);
      const created = await writer.insert({
        ...data,
        catalogKey: key,
        curatedAt: new Date(),
      });
      await writer.audit({
        actorUserId,
        actorOrigin: 'admin',
        action: 'catalog.exercise_created',
        after: snapshot(created),
      });
      return { id: created.id };
    });
  }
}
