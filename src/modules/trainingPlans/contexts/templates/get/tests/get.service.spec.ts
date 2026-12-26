import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it } from 'vitest';
import { fakePlans, tree } from '../../../tests/fakePlans';
import { GetTemplateService } from '../get.service';

describe('GetTemplateService', () => {
  it('returns the content with the origin of each exercise, not its file', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findTemplate.mockResolvedValue(tree({ studentId: null }));

    const result = await new GetTemplateService(repository, noPreviews).execute('org', 'plan');

    const [item] = result.workouts[0].exercises;
    expect(item).toMatchObject({ id: 'item', exerciseId: 'ex', hasFile: true });
    expect(item).not.toHaveProperty('mediaId');
  });

  it('refuses a template the organization does not have', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findTemplate.mockResolvedValue(null);

    await expect(
      new GetTemplateService(repository, noPreviews).execute('org', 'plan'),
    ).rejects.toMatchObject({ errorCode: 'template_not_found' });
  });
});
