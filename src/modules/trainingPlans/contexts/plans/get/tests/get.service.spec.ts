import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it } from 'vitest';
import { fakePlans, tree } from '../../../tests/fakePlans';
import { GetStudentPlanService } from '../get.service';

describe('GetStudentPlanService', () => {
  it('returns the plan and the frequency, or their absence', async () => {
    const { repository, mocks } = fakePlans();
    const service = new GetStudentPlanService(repository, noPreviews);

    mocks.findStudentPlan.mockResolvedValue({ plan: tree(), weeklyFrequency: 3 });
    await expect(service.execute('org', 's')).resolves.toMatchObject({
      weeklyFrequency: 3,
      plan: { revision: 'rev' },
    });
    mocks.findStudentPlan.mockResolvedValue({ plan: null, weeklyFrequency: null });
    await expect(service.execute('org', 's')).resolves.toEqual({
      weeklyFrequency: null,
      plan: null,
    });
  });

  it('treats a student of another organization as missing', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findStudentPlan.mockResolvedValue(null);

    await expect(
      new GetStudentPlanService(repository, noPreviews).execute('org', 's'),
    ).rejects.toThrow('Student not found');
  });
});
