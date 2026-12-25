import { describe, expect, it, vi } from 'vitest';
import type { StudentsRepository } from '@shared/repository';
import { fakeSessions } from '../../tests/fakeSessions';
import { StudentSessionHistoryService } from '../studentHistory.service';

const query = { page: 1, pageSize: 20 };
const serviceFor = (found: object | null) => {
  const sessions = fakeSessions();
  const findById = vi.fn().mockResolvedValue(found);
  const service = new StudentSessionHistoryService(
    { findById } as unknown as StudentsRepository,
    sessions.repository,
  );
  return { service, findById, ...sessions };
};

describe('StudentSessionHistoryService', () => {
  it.each(['ACTIVE', 'SUSPENDED', 'PENDING'])(
    'lists for a %s student without sessions',
    async (status) => {
      const { service, findById, mocks } = serviceFor({ status });

      await expect(service.execute('org', 'student', query)).resolves.toEqual({
        ...query,
        totalElements: 0,
        totalPages: 0,
        content: [],
      });
      expect(findById).toHaveBeenCalledWith('org', 'student');
      expect(mocks.list).toHaveBeenCalledWith('org', 'student', query);
    },
  );

  it('reads nothing for a student the organization does not have', async () => {
    const { service, mocks } = serviceFor(null);

    await expect(service.execute('org', 'other', query)).rejects.toThrow(
      'Student not found',
    );
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
