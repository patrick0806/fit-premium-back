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
