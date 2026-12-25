import { describe, expect, it } from 'vitest';
import { content, fakePlans, input, tree } from '../../../tests/fakePlans';
import { UpdatePlanService } from '../update.service';

const edit = (weeklyFrequency = 4, revision = 'rev') => ({
  ...content(input({ id: 'item' })),
  revision,
  weeklyFrequency,
});
const withPlan = () => {
  const fake = fakePlans();
  fake.writer.findStudentPlan.mockResolvedValue(tree());
  fake.writer.currentFrequency.mockResolvedValue(3);
  return fake;
};

describe('UpdatePlanService', () => {
  it('saves only the plan of the student, never a template', async () => {
    const { repository, writer } = withPlan();

    await new UpdatePlanService(repository).execute('org', 's', edit());

    expect(writer.save).toHaveBeenCalledTimes(1);
    expect(writer.save.mock.calls[0][0]).toBe('plan');
    expect(writer.lockTemplate).not.toHaveBeenCalled();
    expect(writer.recordFrequency).toHaveBeenCalledWith('s', 4);
  });

  it('keeps the history when the frequency is the same', async () => {
    const { repository, writer } = withPlan();

    await new UpdatePlanService(repository).execute('org', 's', edit(3));

    expect(writer.recordFrequency).not.toHaveBeenCalled();
  });

  it('refuses a plan that changed or was replaced', async () => {
    const { repository, writer } = withPlan();

    await expect(
      new UpdatePlanService(repository).execute('org', 's', edit(4, 'old')),
    ).rejects.toMatchObject({ errorCode: 'plan_changed' });
    expect(writer.save).not.toHaveBeenCalled();
  });

  it('refuses a student without a plan or of another organization', async () => {
    const without = fakePlans();
    await expect(
      new UpdatePlanService(without.repository).execute('org', 's', edit()),
    ).rejects.toMatchObject({ errorCode: 'plan_not_found' });

    without.writer.lockStudent.mockResolvedValue(false);
    await expect(
      new UpdatePlanService(without.repository).execute('org', 's', edit()),
    ).rejects.toThrow('Student not found');
  });
});
