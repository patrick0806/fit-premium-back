import { Injectable } from '@nestjs/common';
import { ExerciseTarget } from '@config/database/schema';
import { TrainingPlansRepository } from '@shared/repository';
import {
  trainingExerciseNotFound,
  templateNotFound,
} from '@shared/training/errors';
import type { PlanContentDto } from '@shared/training/content.schema';
import { resolveContent } from '../resolveContent';
import {
  READY_TEMPLATES,
  type ReadyExercise,
  type ReadyTemplate,
} from './readyTemplates';

const item = (exercise: ReadyExercise, exerciseId: string) => ({
  exerciseId,
  sets: exercise.sets,
  target: exercise.reps ? ExerciseTarget.REPS : ExerciseTarget.DURATION,
  repsMin: exercise.reps?.[0] ?? null,
  repsMax: exercise.reps?.[1] ?? null,
  durationSeconds: exercise.seconds ?? null,
  loadKg: null,
  restSeconds: exercise.rest,
  notes: null,
  joinedToPrevious: false,
});

const keysOf = (...templates: ReadyTemplate[]) => [
  ...new Set(
    templates
      .flatMap((template) => template.workouts)
      .flatMap((workout) => workout.exercises.map((exercise) => exercise.key)),
  ),
];

@Injectable()
export class ReadyTemplatesService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  /** With what each sheet asks, to be read before choosing. */
  async list(organizationId: string) {
    const names = await this.plansRepository.transaction(
      organizationId,
      async (writer) => {
        const found = await writer.catalogExercises(keysOf(...READY_TEMPLATES));
        return new Map(found.map((e) => [e.catalogKey, e.name]));
      },
    );
    return READY_TEMPLATES.map(({ key, name, description, workouts }) => ({
      key,
      name,
      description,
      workouts: workouts.map((workout) => ({
        name: workout.name,
        exercises: workout.exercises.map((exercise) => ({
          name: names.get(exercise.key) ?? 'Exercício indisponível',
          sets: exercise.sets,
          repsMin: exercise.reps?.[0] ?? null,
          repsMax: exercise.reps?.[1] ?? null,
          durationSeconds: exercise.seconds ?? null,
          restSeconds: exercise.rest,
        })),
      })),
    }));
  }

  /** A template of the organization, which it edits as any other. */
  async copy(organizationId: string, key: string): Promise<{ id: string }> {
    const ready = READY_TEMPLATES.find((template) => template.key === key);
    if (!ready) throw templateNotFound();
    return this.plansRepository.transaction(organizationId, async (writer) => {
      const found = await writer.catalogExercises(keysOf(ready));
      const ids = new Map(found.map((e) => [e.catalogKey, e.id]));
      const content: PlanContentDto = {
        name: ready.name,
        workouts: ready.workouts.map((workout) => ({
          name: workout.name,
          exercises: workout.exercises.map((exercise) => {
            const id = ids.get(exercise.key);
            if (!id) throw trainingExerciseNotFound();
            return item(exercise, id);
          }),
        })),
      };
      const rows = await resolveContent(writer, content, null);
      return { id: await writer.insert(null, rows) };
    });
  }
}
