import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it, vi } from 'vitest';
import type { StudentsRepository } from '@shared/repository';
import { fakeSessions } from '../../tests/fakeSessions';
import { StudentSessionDetailService } from '../studentDetail.service';

const serviceFor = (found: object | null) => {
  const sessions = fakeSessions();
  const service = new StudentSessionDetailService(
    {
      findById: vi.fn().mockResolvedValue(found),
    } as unknown as StudentsRepository,
    sessions.repository, noPreviews);
  return { service, ...sessions };
};

describe('StudentSessionDetailService', () => {
  it('returns a session of that student', async () => {
    const { service, mocks } = serviceFor({ id: 'student' });

    await expect(
      service.execute('org', 'student', 'session'),
    ).resolves.toMatchObject({ id: 'session' });
    expect(mocks.findById).toHaveBeenCalledWith('org', 'student', 'session');
  });

  it('answers student not found before looking at sessions', async () => {
    const { service, mocks } = serviceFor(null);

    await expect(service.execute('org', 'other', 'session')).rejects.toThrow(
      'Student not found',
    );
    expect(mocks.findById).not.toHaveBeenCalled();
  });

  it('answers session not found for a session of another student', async () => {
    const { service, mocks } = serviceFor({ id: 'student' });
    mocks.findById.mockResolvedValue(null);

    await expect(
      service.execute('org', 'student', 'theirs'),
    ).rejects.toMatchObject({ response: { errorCode: 'session_not_found' } });
  });
});
