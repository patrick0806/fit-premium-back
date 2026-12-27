import { vi } from 'vitest';
import { ExerciseTarget } from '@config/database/schema';
import type {
  ExerciseRow,
  PlanTree,
  PlanWriter,
  TrainingPlansRepository,
} from '@shared/repository/trainingPlans.repository';
import type { ExerciseInputDto } from '@shared/training/content.schema';
import { exercise } from '../../../exercises/contexts/tests/fakeExercises';

export const row = (values: Partial<ExerciseRow> = {}): ExerciseRow => ({
  id: 'item',
  exerciseId: 'ex',
  name: 'Agachamento antigo',
  muscleGroup: exercise().muscleGroup,
  category: exercise().category,
  instructions: null,
  videoUrl: null,
  mediaId: 'media',
  sets: 3,
  target: ExerciseTarget.REPS,
  repsMin: 8,
  repsMax: null,
  durationSeconds: null,
  loadKg: null,
  restSeconds: null,
  joinedToPrevious: false,
  notes: null,
  ...values,
});

export const tree = (values: Partial<PlanTree> = {}): PlanTree => ({
  id: 'plan',
  studentId: 'student',
  revision: 'rev',
  updatedAt: new Date('2027-01-01T00:00:00Z'),
  name: 'Hipertrofia',
  workouts: [{ id: 'workout', name: 'Pernas', exercises: [row()] }],
  ...values,
});

export const input = (
  values: Partial<ExerciseInputDto> = {},
): ExerciseInputDto => ({
  sets: 4,
  target: ExerciseTarget.REPS,
  repsMin: 10,
  repsMax: 12,
  durationSeconds: null,
  loadKg: 40,
  restSeconds: 90,
  joinedToPrevious: false,
  notes: null,
  ...values,
});

export const content = (...exercises: ExerciseInputDto[]) => ({
  name: 'Novo nome',
  workouts: [
    {
      id: undefined as string | undefined,
      name: null,
      exercises: exercises.length ? exercises : [input({ exerciseId: 'ex' })],
    },
  ],
});

export function fakePlans() {
  const writer = {
    lockTemplate: vi.fn().mockResolvedValue(tree({ studentId: null })),
    seatForPlan: vi.fn().mockResolvedValue(true),
    lockStudent: vi.fn().mockResolvedValue(true),
    findStudentPlan: vi.fn().mockResolvedValue(null),
    catalogExercises: vi.fn(),
    libraryExercises: vi.fn().mockResolvedValue([exercise({ mediaId: 'new' })]),
    holdMedia: vi.fn().mockResolvedValue(true),
    insert: vi.fn().mockResolvedValue('new-plan'),
    save: vi.fn(),
    remove: vi.fn(),
    currentFrequency: vi.fn().mockResolvedValue(null),
    recordFrequency: vi.fn(),
  } satisfies PlanWriter;
  const mocks = {
    transaction: vi.fn((_org: string, work: (w: PlanWriter) => unknown) =>
      work(writer),
    ),
    listTemplates: vi.fn(),
    findTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
    findStudentPlan: vi.fn(),
    findStudentItem: vi.fn(),
  };
  return {
    writer,
    mocks,
    repository: mocks as unknown as TrainingPlansRepository,
  };
}
