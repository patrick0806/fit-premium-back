import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { beforeEach, describe, expect, it } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { CompleteSessionService } from '../complete.service';

describe('CompleteSessionService', () => {
  let fake: ReturnType<typeof fakeSessions>;
  let service: CompleteSessionService;
  beforeEach(() => {
    fake = fakeSessions();
    service = new CompleteSessionService(fake.repository, noPreviews);
  });

  it('completes with the last set of the last exercise done', async () => {
    await service.execute(student, 'session');

    // Only that set is looked at: earlier ones may have been skipped.
    expect(fake.writer.hasSet).toHaveBeenCalledTimes(1);
    expect(fake.writer.hasSet).toHaveBeenCalledWith('last', 2);
    expect(fake.writer.close).toHaveBeenCalledWith(
      'session',
      'COMPLETED',
      expect.any(Date),
    );
  });

  it('refuses while the last set is pending', async () => {
    fake.writer.hasSet.mockResolvedValue(false);

    await expect(service.execute(student, 'session')).rejects.toMatchObject({
      response: { errorCode: 'last_set_pending' },
    });
    expect(fake.writer.close).not.toHaveBeenCalled();
  });

  it('answers the same when asked again', async () => {
    fake.writer.lockSession.mockResolvedValue(
      read({ status: TrainingSessionStatus.COMPLETED }),
    );

    await expect(service.execute(student, 'session')).resolves.toMatchObject({
      id: 'session',
    });
    expect(fake.writer.close).not.toHaveBeenCalled();
  });

  it('refuses an incomplete session', async () => {
    fake.writer.lockSession.mockResolvedValue(read({ day: '2020-01-01' }));

    await expect(service.execute(student, 'session')).rejects.toMatchObject({
      response: { errorCode: 'session_closed' },
    });
  });

  it('hides a session that is not of the student', async () => {
    fake.writer.lockSession.mockResolvedValue(null);

    await expect(service.execute(student, 'session')).rejects.toMatchObject({
      response: { errorCode: 'session_not_found' },
    });
  });
});
