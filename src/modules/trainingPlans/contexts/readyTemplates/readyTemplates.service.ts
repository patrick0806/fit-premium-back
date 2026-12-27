import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import { findReady, keysOf, readyRows } from './readyContent';
import { READY_TEMPLATES } from './readyTemplates';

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
    const ready = findReady(key);
    return this.plansRepository.transaction(organizationId, async (writer) => ({
      id: await writer.insert(null, await readyRows(writer, ready)),
    }));
  }
}
