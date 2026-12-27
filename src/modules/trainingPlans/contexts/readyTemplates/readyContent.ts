import { ExerciseTarget } from '@config/database/schema';
import type {
  PlanRows,
  PlanWriter,
} from '@shared/repository/trainingPlans.repository';
import type { PlanContentDto } from '@shared/training/content.schema';
import {
  templateNotFound,
  trainingExerciseNotFound,
} from '@shared/training/errors';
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

export const keysOf = (...templates: ReadyTemplate[]) => [
  ...new Set(
    templates
      .flatMap((template) => template.workouts)
      .flatMap((workout) => workout.exercises.map((exercise) => exercise.key)),
  ),
];

export function findReady(key: string): ReadyTemplate {
  const ready = READY_TEMPLATES.find((template) => template.key === key);
  if (!ready) throw templateNotFound();
  return ready;
}

/** The rows of a ready template, with the catalog as it is now. */
export async function readyRows(
  writer: PlanWriter,
  ready: ReadyTemplate,
): Promise<PlanRows> {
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
  return resolveContent(writer, content, null);
}
