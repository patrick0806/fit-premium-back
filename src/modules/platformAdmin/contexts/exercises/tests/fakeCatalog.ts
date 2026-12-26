import { vi } from 'vitest';
import { exercise } from '@modules/exercises/contexts/tests/fakeExercises';
import type { CatalogState } from '@shared/exercises/importPlan';
import type { CatalogExercisesRepository } from '@shared/repository';

export const globalExercise = (values: Parameters<typeof exercise>[0] = {}) =>
  exercise({ organizationId: null, catalogKey: 'agachamento', ...values });

export function fakeCatalog(state: Partial<CatalogState> = {}) {
  const current: CatalogState = {
    exercises: [],
    removedKeys: [],
    ...state,
  };
  const writer = {
    state: vi.fn(async () => current),
    find: vi.fn().mockResolvedValue(null),
    holdMedia: vi.fn().mockResolvedValue(true),
    insert: vi.fn(async (values: object) => globalExercise(values)),
    update: vi.fn(),
    remove: vi.fn(),
    forgetRemoval: vi.fn(),
    audit: vi.fn(),
  };
  const mocks = {
    list: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    find: vi.fn().mockResolvedValue(null),
    state: vi.fn(async () => current),
    withLock: vi.fn((work: (w: typeof writer) => unknown) => work(writer)),
  };
  return {
    writer,
    mocks,
    repository: mocks as unknown as CatalogExercisesRepository,
  };
}
