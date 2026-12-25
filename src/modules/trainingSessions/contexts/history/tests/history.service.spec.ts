import { describe, expect, it } from 'vitest';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { SessionHistoryService } from '../history.service';

describe('SessionHistoryService', () => {
  it('pages the sessions of the student, showing a past one as incomplete', async () => {
    const { repository, mocks } = fakeSessions();
    mocks.list.mockResolvedValue({
      rows: [{ ...read({ day: '2020-01-01' }), totalSets: 12, doneSets: 5 }],
      total: 21,
    });

    const page = await new SessionHistoryService(repository).execute(student, {
      page: 2,
      pageSize: 20,
    });

    expect(mocks.list).toHaveBeenCalledWith('org', 'student', {
      page: 2,
      pageSize: 20,
    });
    expect(page).toMatchObject({ totalElements: 21, totalPages: 2 });
    expect(page.content[0]).toMatchObject({
      status: 'INCOMPLETE',
      doneSets: 5,
      totalSets: 12,
    });
    expect(Object.keys(page.content[0])).not.toContain('studentId');
  });
});
