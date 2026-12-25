import { describe, expect, it } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { UnmarkSetService } from '../unmarkSet.service';

const address = { sessionId: 'session', exerciseId: 'first', setNumber: 1 };

describe('UnmarkSetService', () => {
  it('removes the set', async () => {
    const { repository, writer } = fakeSessions();

    await new UnmarkSetService(repository).execute(student, address);

    expect(writer.removeSet).toHaveBeenCalledWith('first', 1);
  });

  it('changes nothing in a closed session', async () => {
    const { repository, writer } = fakeSessions();
    writer.lockSession.mockResolvedValue(
      read({ status: TrainingSessionStatus.COMPLETED }),
    );

    await expect(
      new UnmarkSetService(repository).execute(student, address),
    ).rejects.toMatchObject({ response: { errorCode: 'session_closed' } });
    expect(writer.removeSet).not.toHaveBeenCalled();
  });
});
