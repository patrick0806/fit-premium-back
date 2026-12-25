import type { Exercise } from '@config/database/schema';

export const scopeOf = (exercise: Exercise) =>
  exercise.organizationId === null ? 'GLOBAL' : 'OWN';

/** Field by field: nothing of the row goes out by accident. */
export const summaryBase = (exercise: Exercise) =>
  ({
    id: exercise.id,
    name: exercise.name,
    muscleGroup: exercise.muscleGroup,
    category: exercise.category,
    scope: scopeOf(exercise),
  }) as const;
