import { describe, expect, it, vi } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import type { OverviewRepository } from '@shared/repository';
import { GetOverviewService } from '../get.service';

/** A Thursday, at noon in Brasília. */
const NOW = new Date('2026-12-10T15:00:00Z');
const at = (day: string) => new Date(`${day}T15:00:00Z`);

const data = (overrides: object = {}) => ({
  students: [
    { id: 's1', activatedAt: at('2026-11-01'), planName: 'Força' },
    { id: 's2', activatedAt: null, planName: null },
    { id: 's3', activatedAt: at('2026-12-01'), planName: null },
  ],
  changes: [
    { studentId: 's1', weeklyFrequency: 7, effectiveFrom: at('2026-11-01') },
  ],
  suspensions: [],
  completed: [
    { studentId: 's1', day: '2026-12-01' },
    { studentId: 's1', day: '2026-12-07' },
    { studentId: 's1', day: '2026-11-30' },
    { studentId: 's3', day: '2026-12-08' },
  ],
  recent: [
    {
      sessionId: 'x1',
      studentId: 's1',
      day: '2026-12-07',
      status: TrainingSessionStatus.IN_PROGRESS,
    },
  ],
  ...overrides,
});

const setup = (overrides: object = {}) => {
  const read = vi.fn().mockResolvedValue(data(overrides));
  const service = new GetOverviewService({
    read,
  } as unknown as OverviewRepository);
  return { read, service };
};

describe('GetOverviewService', () => {
  it('counts each day of this week beside the week before', async () => {
    const { read, service } = setup();

    const { week } = await service.execute('o1', NOW);

    expect(read).toHaveBeenCalledWith('o1', '2026-11-30', 8);
    expect(week.days).toHaveLength(7);
    expect(week.days[0]).toEqual({
      day: '2026-12-07',
      completed: 1,
      previous: 1,
    });
    expect(week).toMatchObject({ total: 2, previousTotal: 2 });
  });

  it('gives a percentage only to whom was expected to train', async () => {
    const { service } = setup();

    const { students, month } = await service.execute('o1', NOW);

    expect(students[0].frequency).toEqual({
      completed: 2,
      expected: 10,
      percent: 20,
    });
    expect(students[1]).toEqual({
      studentId: 's2',
      planName: null,
      frequency: null,
    });
    expect(students[2].frequency?.percent).toBeNull();
    expect(month).toEqual({ completed: 2, expected: 10, percent: 20 });
  });

  it('tells a session left open as incomplete and no percent at all', async () => {
    const { service } = setup({ students: [] });

    const result = await service.execute('o1', NOW);

    expect(result.recentSessions[0].status).toBe(
      TrainingSessionStatus.INCOMPLETE,
    );
    expect(result.month.percent).toBeNull();
  });
});
