import { vi, type Mock } from 'vitest';
import {
  ExerciseTarget,
  TrainingSessionStatus,
  type TrainingSession,
} from '@config/database/schema';
import {
  withDerivedStatus,
  type SessionTree,
  type SessionWriter,
  type TrainingSessionsRepository,
} from '@shared/repository/trainingSessions.repository';
import { sessionDay } from '@shared/training/sessionDay';

export const student = {
  kind: 'student' as const,
  id: 'student',
  organizationId: 'org',
  anamnesisOnly: false,
};

export const stored = (
  values: Partial<TrainingSession> = {},
): TrainingSession => ({
  id: 'session',
  organizationId: 'org',
  studentId: 'student',
  status: TrainingSessionStatus.IN_PROGRESS,
  day: sessionDay(new Date()),
  planId: 'plan',
  workoutId: 'workout',
  workoutPosition: 0,
  planName: 'Hipertrofia',
  workoutName: 'Pernas',
  startedAt: new Date(),
  completedAt: null,
  effort: null,
  feedback: null,
  feedbackAt: null,
  ...values,
});

/** What the repository returns: the status already derived from the day. */
export const read = (values: Partial<TrainingSession> = {}) =>
  withDerivedStatus(stored(values));

export const tree = (values: Partial<TrainingSession> = {}): SessionTree => ({
  ...read(values),
  exercises: [
    {
      id: 'exercise',
      position: 0,
      name: 'Agachamento',
      muscleGroup: 'QUADRICEPS' as never,
      category: 'STRENGTH' as never,
      instructions: null,
      videoUrl: null,
      mediaId: 'media',
      sets: 3,
      target: ExerciseTarget.REPS,
      repsMin: 10,
      repsMax: null,
      durationSeconds: null,
      loadKg: 60,
      restSeconds: 90,
      joinedToPrevious: false,
      notes: null,
      doneSets: [{ setNumber: 1, loadKg: 62.5, reps: 8 }],
    },
  ],
});

export function fakeSessions(): {
  writer: Record<keyof SessionWriter, Mock>;
  mocks: Record<keyof TrainingSessionsRepository, Mock>;
  repository: TrainingSessionsRepository;
} {
  const writer = {
    lockStudent: vi.fn().mockResolvedValue(true),
    findPlan: vi.fn().mockResolvedValue(null),
    lockOpen: vi.fn().mockResolvedValue(null),
    lockSession: vi.fn(async () => read()),
    close: vi.fn(),
    insert: vi.fn().mockResolvedValue('session'),
    exercisesOf: vi.fn().mockResolvedValue([
      { id: 'first', sets: 3, target: ExerciseTarget.REPS },
      { id: 'last', sets: 2, target: ExerciseTarget.DURATION },
    ]),
    hasSet: vi.fn().mockResolvedValue(true),
    saveSet: vi.fn(),
    removeSet: vi.fn(),
    saveFeedback: vi.fn(),
  } satisfies SessionWriter;
  const mocks = {
    transaction: vi.fn((_org: string, work: (w: SessionWriter) => unknown) =>
      work(writer),
    ),
    findCurrent: vi.fn().mockResolvedValue(null),
    findById: vi.fn(async () => tree() as SessionTree | null),
    list: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    findLastCompleted: vi.fn().mockResolvedValue(null),
    findExerciseMedia: vi.fn(),
  };
  const repository = mocks as unknown as TrainingSessionsRepository;
  return { writer, mocks, repository };
}
