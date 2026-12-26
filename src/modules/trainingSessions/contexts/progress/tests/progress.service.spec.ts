import { describe, expect, it, vi } from 'vitest';
import { ProgressService } from '../progress.service';

const student = { organizationId: 'org', id: 'student' } as never;
const now = new Date('2026-11-04T15:00:00Z');

function service(activatedAt: Date | null) {
  const reader = {
    completedSets: async () => [
      { sessionId: 'a', day: '2026-11-03', exercise: 'X', loadKg: 10, reps: 5 },
      { sessionId: 'a', day: '2026-11-03', exercise: 'X', loadKg: 10, reps: 5 },
    ],
    activatedAt: async () => activatedAt,
    changes: async () => [
      { weeklyFrequency: 1, effectiveFrom: new Date('2026-11-02T12:00:00Z') },
    ],
    suspensions: async () => [],
  };
  const read = vi.fn((_org, _id, work) => work(reader));
  return { read, service: new ProgressService({ read } as never) };
}

describe('ProgressService', () => {
  it('reads only the signed-in student and counts each session once', async () => {
    const it_ = service(new Date('2026-11-02T12:00:00Z'));
    const result = await it_.service.execute(student, { range: '30' }, now);

    expect(it_.read).toHaveBeenCalledWith('org', 'student', expect.anything());
    expect(result.streak).toMatchObject({ current: 1, week: { done: 1 } });
    expect(result.totals.volumeKg).toBe(100);
    expect(result.today).toBe('2026-11-04');
  });

  it('has no streak before the activation', async () => {
    const result = await service(null).service.execute(
      student,
      { range: 'all' },
      now,
    );
    expect(result.streak).toBeNull();
  });
});
