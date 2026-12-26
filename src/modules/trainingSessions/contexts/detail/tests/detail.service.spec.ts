import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it } from 'vitest';
import { fakeSessions, student, tree } from '../../tests/fakeSessions';
import { SessionDetailService } from '../detail.service';

describe('SessionDetailService', () => {
  it('returns a session of the student without internal ids', async () => {
    const { repository, mocks } = fakeSessions();
    mocks.findById.mockResolvedValue(tree({ day: '2020-01-01' }));

    const session = await new SessionDetailService(repository, noPreviews).execute(
      student,
      'session',
    );

    expect(mocks.findById).toHaveBeenCalledWith('org', 'student', 'session');
    expect(session.status).toBe('INCOMPLETE');
    for (const hidden of ['mediaId', 'studentId', 'planId', 'workoutId']) {
      expect(JSON.stringify(session)).not.toContain(`"${hidden}"`);
    }
  });

  it('hides a session that is not of the student', async () => {
    const { repository, mocks } = fakeSessions();
    mocks.findById.mockResolvedValue(null);

    await expect(
      new SessionDetailService(repository, noPreviews).execute(student, 'session'),
    ).rejects.toMatchObject({ response: { errorCode: 'session_not_found' } });
  });
});
