import { describe, expect, it } from 'vitest';
import { fakePlans, tree } from '../../../tests/fakePlans';
import { ViewOwnPlanService } from '../plan.service';

const student = { kind: 'student' as const, id: 's', organizationId: 'org' };

describe('ViewOwnPlanService', () => {
  it('reads only the plan of the signed-in student, without internal data', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findStudentPlan.mockResolvedValue({ plan: tree(), weeklyFrequency: 3 });

    const result = await new ViewOwnPlanService(repository).execute(student);

    expect(mocks.findStudentPlan).toHaveBeenCalledWith('org', 's');
    expect(Object.keys(result.plan!)).toEqual([
      'name',
      'weeklyFrequency',
      'workouts',
    ]);
    const text = JSON.stringify(result);
    for (const secret of ['mediaId', 'exerciseId', 'studentId', 'revision', 'url']) {
      expect(text.includes(`"${secret}"`)).toBe(false);
    }
  });

  it('says there is no plan', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findStudentPlan.mockResolvedValue({ plan: null, weeklyFrequency: null });

    await expect(
      new ViewOwnPlanService(repository).execute(student),
    ).resolves.toEqual({ plan: null });
  });
});
