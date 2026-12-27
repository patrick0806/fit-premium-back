import type { StorageDisk } from '@nestjs/storage';
import { InMemoryDisk } from '@nestjs/storage';
import { vi } from 'vitest';
import {
  ExerciseCategory,
  MediaKind,
  MediaStatus,
  MuscleGroup,
  type Exercise,
  type ExerciseMedia,
} from '@config/database/schema';
import type {
  ExerciseMediaRepository,
  ExercisesRepository,
} from '@shared/repository';
import type { ExerciseDto } from '@shared/exercises/exercise.schema';

export const exercise = (values: Partial<Exercise> = {}): Exercise => ({
  id: 'ex',
  organizationId: 'org',
  catalogKey: null,
  name: 'Agachamento',
  muscleGroup: MuscleGroup.QUADRICEPS,
  category: ExerciseCategory.FREE_WEIGHT,
  instructions: 'Desça.\nSuba.',
  videoUrl: null,
  mediaId: null,
  curatedAt: null,
  createdAt: new Date('2027-01-01T00:00:00Z'),
  updatedAt: new Date('2027-01-01T00:00:00Z'),
  ...values,
});

export const media = (values: Partial<ExerciseMedia> = {}): ExerciseMedia => ({
  id: 'media',
  organizationId: 'org',
  kind: MediaKind.VIDEO,
  contentType: 'video/mp4',
  size: 16,
  status: MediaStatus.READY,
  hasThumbnail: false,
  isAnimation: false,
  createdAt: new Date('2027-01-01T00:00:00Z'),
  ...values,
});

export const dto: ExerciseDto = {
  name: 'Agachamento',
  muscleGroup: MuscleGroup.QUADRICEPS,
  category: ExerciseCategory.FREE_WEIGHT,
  instructions: null,
  videoUrl: null,
  mediaId: null,
};

export function fakeExercises() {
  const mocks = {
    list: vi.fn(),
    findVisible: vi.fn(),
    create: vi.fn(),
    updateOwn: vi.fn(),
    deleteOwn: vi.fn(),
  };
  return { mocks, repository: mocks as unknown as ExercisesRepository };
}

/** `withMedia` runs the work on `locked`, as the repository does with the row. */
export function fakeMedia(locked: ExerciseMedia | null = null) {
  const mocks = {
    findVisible: vi.fn(),
    reserve: vi.fn().mockResolvedValue({ outcome: 'saved', unused: [] }),
    markReady: vi.fn(),
    remove: vi.fn(),
    withMedia: vi.fn(),
  };
  mocks.withMedia.mockImplementation((_org, _id, work) =>
    locked
      ? work({ media: locked, markReady: mocks.markReady, remove: mocks.remove })
      : Promise.resolve(null),
  );
  return { mocks, repository: mocks as unknown as ExerciseMediaRepository };
}

export const memoryDisk = (): StorageDisk =>
  new InMemoryDisk({
    signedUrls: {
      baseUrl: 'http://localhost/files',
      keys: ['unit-tests-signing-key-with-32-bytes'],
    },
  });
