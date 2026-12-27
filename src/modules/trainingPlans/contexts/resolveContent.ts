import { randomUUID } from 'node:crypto';
import type { Exercise } from '@config/database/schema';
import { mediaNotFound } from '@shared/exercises/errors';
import type {
  ExerciseRow,
  PlanRows,
  PlanTree,
  PlanWriter,
} from '@shared/repository/trainingPlans.repository';
import type {
  ExerciseInputDto,
  PlanContentDto,
} from '@shared/training/content.schema';
import {
  exerciseRepeated,
  planItemNotFound,
  trainingExerciseNotFound,
} from '@shared/training/errors';

const parameters = (input: ExerciseInputDto) => ({
  sets: input.sets,
  target: input.target,
  repsMin: input.repsMin,
  repsMax: input.repsMax,
  durationSeconds: input.durationSeconds,
  loadKg: input.loadKg,
  restSeconds: input.restSeconds,
  notes: input.notes,
  joinedToPrevious: input.joinedToPrevious,
});

/** What an item keeps of the exercise at the moment it is added. */
const copyOf = (exercise: Exercise) => ({
  exerciseId: exercise.id,
  name: exercise.name,
  muscleGroup: exercise.muscleGroup,
  category: exercise.category,
  instructions: exercise.instructions,
  videoUrl: exercise.videoUrl,
  mediaId: exercise.mediaId,
});

/** Fails when a file of the plan cannot be used, and keeps the others. */
export async function holdFiles(writer: PlanWriter, rows: PlanRows) {
  const files = rows.workouts.flatMap((workout) =>
    workout.exercises.flatMap((item) => item.mediaId ?? []),
  );
  if (!(await writer.holdMedia(files))) throw mediaNotFound();
}

/** An item whose exercise left the library has nothing to be compared by. */
function refuseRepeated(rows: PlanRows) {
  for (const { exercises } of rows.workouts) {
    const ids = exercises.flatMap((item) => item.exerciseId ?? []);
    if (new Set(ids).size < ids.length) throw exerciseRepeated();
  }
}

/**
 * Turns what the editor sent into rows: kept items keep their copy of the
 * exercise, new ones copy it from the library. `current` is the plan being
 * replaced, and only its ids are accepted.
 */
export async function resolveContent(
  writer: PlanWriter,
  content: PlanContentDto,
  current: PlanTree | null,
): Promise<PlanRows> {
  const workoutIds = new Set(current?.workouts.map((workout) => workout.id));
  const items = new Map(
    current?.workouts.flatMap((workout) =>
      workout.exercises.map((item) => [item.id, item] as const),
    ),
  );
  const inputs = content.workouts.flatMap((workout) => workout.exercises);
  const wanted = [...new Set(inputs.flatMap((input) => input.exerciseId ?? []))];
  const library = new Map(
    (await writer.libraryExercises(wanted)).map((e) => [e.id, e]),
  );

  const toRow = (input: ExerciseInputDto): ExerciseRow => {
    if (input.id) {
      const kept = items.get(input.id);
      if (!kept) throw planItemNotFound();
      return { ...kept, ...parameters(input) };
    }
    const exercise = library.get(input.exerciseId!);
    if (!exercise) throw trainingExerciseNotFound();
    return { id: randomUUID(), ...copyOf(exercise), ...parameters(input) };
  };

  const rows: PlanRows = {
    name: content.name,
    workouts: content.workouts.map((workout) => {
      if (workout.id && !workoutIds.has(workout.id)) throw planItemNotFound();
      return {
        id: workout.id ?? randomUUID(),
        name: workout.name,
        exercises: workout.exercises.map(toRow),
      };
    }),
  };
  refuseRepeated(rows);
  await holdFiles(writer, rows);
  return rows;
}

/** An independent copy, with its own ids. The library is not read again. */
export const cloneContent = (plan: PlanRows): PlanRows => ({
  name: plan.name,
  workouts: plan.workouts.map((workout) => ({
    id: randomUUID(),
    name: workout.name,
    exercises: workout.exercises.map((item) => ({ ...item, id: randomUUID() })),
  })),
});
