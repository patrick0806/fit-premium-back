import { describe, expect, it } from 'vitest';
import { summarizeProgress } from '../progress';

const set = (
  day: string,
  loadKg: number | null,
  reps: number | null,
  exercise = 'Agachamento',
  sessionId = day,
) => ({ sessionId, day, exercise, loadKg, reps });

const rows = [
  set('2026-10-01', 50, 10),
  set('2026-11-20', 60, 8),
  set('2026-12-10', 60, 10),
  set('2026-12-10', 70, 8),
  set('2026-12-10', null, null, 'Prancha'),
  set('2026-12-10', null, 12, 'Flexão'),
];

describe('summarizeProgress', () => {
  it('compares the range with the one before, by informed values only', () => {
    const { totals } = summarizeProgress(rows, '2026-12-25', 30);
    expect(totals).toEqual({
      completed: 1,
      previousCompleted: 1,
      volumeKg: 1160,
      previousVolumeKg: 480,
    });
  });

  it('takes the heaviest set of each day, skipping what has no values', () => {
    const { exercises } = summarizeProgress(rows, '2026-12-25', 90);
    expect(exercises.map((e) => e.name)).toEqual(['Agachamento', 'Flexão']);
    expect(exercises[0].points).toEqual([
      { day: '2026-10-01', loadKg: 50, reps: 10 },
      { day: '2026-11-20', loadKg: 60, reps: 8 },
      { day: '2026-12-10', loadKg: 70, reps: 8 },
    ]);
  });

  it('keeps records and trained days of all time', () => {
    const result = summarizeProgress(rows, '2026-12-25', 30);
    expect(result.records).toEqual([
      { name: 'Agachamento', day: '2026-12-10', loadKg: 70, reps: 8, sets: 2 },
    ]);
    expect(result.trainedDays).toHaveLength(3);
  });

  it('has nothing to compare with when the range is everything', () => {
    const { totals } = summarizeProgress(rows, '2026-12-25', null);
    expect(totals).toMatchObject({
      completed: 3,
      previousCompleted: null,
      previousVolumeKg: null,
    });
  });
});
