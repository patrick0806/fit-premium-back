import { describe, expect, it } from 'vitest';
import { fakePlans, tree } from '../../../tests/fakePlans';
import { RemovePlanService } from '../remove.service';

describe('RemovePlanService', () => {
  it('removes the plan and records that nothing is planned', async () => {
    const { repository, writer } = fakePlans();
    writer.findStudentPlan.mockResolvedValue(tree());

    await new RemovePlanService(repository).execute('org', 's');

    expect(writer.remove).toHaveBeenCalledWith('plan');
    expect(writer.recordFrequency).toHaveBeenCalledWith('s', null);
  });

  it('refuses without a plan or a student', async () => {
    const { repository, writer } = fakePlans();
    const service = new RemovePlanService(repository);

    await expect(service.execute('org', 's')).rejects.toMatchObject({
      errorCode: 'plan_not_found',
    });
    writer.lockStudent.mockResolvedValue(false);
    await expect(service.execute('org', 's')).rejects.toThrow('Student not found');
    expect(writer.recordFrequency).not.toHaveBeenCalled();
  });
});
