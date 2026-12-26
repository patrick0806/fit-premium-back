import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it } from 'vitest';
import { fakeSessions, student, tree } from '../../tests/fakeSessions';
import { CurrentSessionService } from '../current.service';

describe('CurrentSessionService', () => {
  it('returns the session open today of this student', async () => {
    const { repository, mocks } = fakeSessions();
    mocks.findCurrent.mockResolvedValue(tree());

    const { session } = await new CurrentSessionService(repository, noPreviews).execute(
      student,
    );

    expect(mocks.findCurrent).toHaveBeenCalledWith('org', 'student');
    expect(session?.exercises[0].doneSets).toEqual([
      { number: 1, loadKg: 62.5, reps: 8 },
    ]);
    expect(session?.exercises[0].hasFile).toBe(true);
  });

  it('answers null without one', async () => {
    const { repository } = fakeSessions();

    await expect(
      new CurrentSessionService(repository, noPreviews).execute(student),
    ).resolves.toEqual({ session: null });
  });
});
