import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaSigner } from '@shared/exercises/mediaSigner';
import type { ExerciseMediaRepository } from '@shared/repository';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { SessionMediaService } from '../media.service';

describe('SessionMediaService', () => {
  const findVisible = vi.fn();
  const sign = vi.fn();
  let fake: ReturnType<typeof fakeSessions>;
  let service: SessionMediaService;
  const ask = () => service.execute(student, 'session', 'exercise');
  beforeEach(() => {
    fake = fakeSessions();
    findVisible.mockReset().mockResolvedValue({ id: 'media' });
    sign.mockReset().mockResolvedValue({
      id: 'media',
      kind: 'VIDEO',
      url: 'signed',
      expiresAt: 'later',
    });
    service = new SessionMediaService(
      fake.repository,
      { findVisible } as unknown as ExerciseMediaRepository,
      { sign } as unknown as MediaSigner,
    );
    fake.mocks.findExerciseMedia.mockResolvedValue({
      ...read(),
      mediaId: 'media',
    });
  });

  it('signs the file of an exercise of the open session', async () => {
    await expect(ask()).resolves.toEqual({
      kind: 'VIDEO',
      url: 'signed',
      expiresAt: 'later',
    });
    expect(fake.mocks.findExerciseMedia).toHaveBeenCalledWith(
      'org',
      'student',
      'session',
      'exercise',
    );
    expect(findVisible).toHaveBeenCalledWith('org', 'media');
  });

  it('hides a session that is not of the student', async () => {
    fake.mocks.findExerciseMedia.mockResolvedValue(null);

    await expect(ask()).rejects.toMatchObject({
      response: { errorCode: 'session_not_found' },
    });
  });

  it.each([
    ['a session of a past day', read({ day: '2020-01-01' }), 'media'],
    ['an exercise without a file', read(), null],
  ])('gives nothing for %s', async (_case, session, mediaId) => {
    fake.mocks.findExerciseMedia.mockResolvedValue({ ...session, mediaId });

    await expect(ask()).rejects.toMatchObject({
      response: { errorCode: 'media_not_found' },
    });
    expect(sign).not.toHaveBeenCalled();
  });

  it('gives nothing for a file that is not visible', async () => {
    findVisible.mockResolvedValue(null);

    await expect(ask()).rejects.toMatchObject({
      response: { errorCode: 'media_not_found' },
    });
  });
});
