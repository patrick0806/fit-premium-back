import { describe, expect, it } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import { toSessionDetail } from '../sessionView';

const session = (status: TrainingSessionStatus) =>
  ({
    status,
    exercises: [{ id: 'e', mediaId: 'm', doneSets: [] }],
  }) as never;
const previews = new Map([
  ['m', { mediaKind: 'IMAGE' as never, thumbnailUrl: 'signed' }],
]);

describe('thumbnails of a session', () => {
  it('shows them only while the session is open', () => {
    const shown = (status: TrainingSessionStatus) =>
      toSessionDetail(session(status), previews).exercises[0].thumbnailUrl;

    expect(shown(TrainingSessionStatus.IN_PROGRESS)).toBe('signed');
    expect(shown(TrainingSessionStatus.COMPLETED)).toBeNull();
    expect(shown(TrainingSessionStatus.INCOMPLETE)).toBeNull();
  });
});

describe('the last time of an exercise', () => {
  const open = (previous?: object) =>
    ({
      status: TrainingSessionStatus.IN_PROGRESS,
      exercises: [{ id: 'e', mediaId: null, doneSets: [], previous }],
    }) as never;

  it('gives the sets informed then', () => {
    const view = toSessionDetail(
      open({
        day: '2026-12-01',
        sets: [{ setNumber: 2, loadKg: 20, reps: 12 }],
      }),
    );

    expect(view.exercises[0].previous).toEqual({
      day: '2026-12-01',
      sets: [{ number: 2, loadKg: 20, reps: 12 }],
    });
  });

  it('gives nothing when there is no record', () => {
    expect(toSessionDetail(open()).exercises[0].previous).toBeNull();
  });
});
