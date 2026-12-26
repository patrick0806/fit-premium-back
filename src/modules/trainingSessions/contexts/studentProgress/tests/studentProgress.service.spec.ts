import { describe, expect, it, vi } from 'vitest';
import type { StudentsRepository } from '@shared/repository';
import type { ProgressService } from '../../progress/progress.service';
import { StudentProgressService } from '../studentProgress.service';

const setup = (found: object | undefined) => {
  const execute = vi.fn().mockResolvedValue('progress');
  const findById = vi.fn().mockResolvedValue(found);
  const service = new StudentProgressService(
    { findById } as unknown as StudentsRepository,
    { execute } as unknown as ProgressService,
  );
  return { execute, findById, service };
};

describe('StudentProgressService', () => {
  it('reads the progress of a student of the organization', async () => {
    const { service, execute, findById } = setup({ id: 's1' });

    await expect(service.execute('o1', 's1', { range: '30' })).resolves.toBe(
      'progress',
    );
    expect(findById).toHaveBeenCalledWith('o1', 's1');
    expect(execute).toHaveBeenCalledWith(
      { organizationId: 'o1', id: 's1' },
      { range: '30' },
    );
  });

  it('does not tell anything about a student of another', async () => {
    const { service, execute } = setup(undefined);

    await expect(
      service.execute('o1', 's2', { range: '30' }),
    ).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
  });
});
