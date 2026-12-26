import { vi, type Mock } from 'vitest';
import type { TrainingFrequencyRepository } from '@shared/repository';
import type { FrequencyReader } from '@shared/repository/trainingFrequency.repository';

const at = (day: string) => new Date(`${day}T12:00:00-03:00`);

interface FakeFrequency {
  repository: TrainingFrequencyRepository;
  read: Mock;
  countCompleted: Mock;
}

/** A student activated on the day given, with frequency 3 since then. */
export function fakeFrequency({
  activation = '2026-01-05' as string | null,
  frequency = 3 as number | null,
  suspendedSince = null as string | null,
  completed = 0,
} = {}): FakeFrequency {
  const countCompleted = vi.fn().mockResolvedValue(completed);
  const reader: FrequencyReader = {
    activatedAt: vi.fn().mockResolvedValue(activation && at(activation)),
    changes: vi
      .fn()
      .mockResolvedValue(
        frequency
          ? [{ weeklyFrequency: frequency, effectiveFrom: at('2026-01-05') }]
          : [],
      ),
    suspensions: vi
      .fn()
      .mockResolvedValue(
        suspendedSince
          ? [{ startedAt: at(suspendedSince), endedAt: null }]
          : [],
      ),
    countCompleted,
    completedSets: vi.fn().mockResolvedValue([]),
  };
  const read = vi.fn(
    (_org: string, _id: string, work: (data: FrequencyReader) => unknown) =>
      work(reader),
  );
  return {
    repository: { read } as unknown as TrainingFrequencyRepository,
    read,
    countCompleted,
  };
}
