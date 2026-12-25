import { describe, expect, it } from 'vitest';
import { fakePlans } from '../../../tests/fakePlans';
import { DeleteTemplateService } from '../delete.service';

describe('DeleteTemplateService', () => {
  it('deletes only within the organization', async () => {
    const { repository, mocks } = fakePlans();
    mocks.deleteTemplate.mockResolvedValue(true);

    await new DeleteTemplateService(repository).execute('org', 't');

    expect(mocks.deleteTemplate).toHaveBeenCalledWith('org', 't');
  });

  it('answers as missing when nothing was removed', async () => {
    const { repository, mocks } = fakePlans();
    mocks.deleteTemplate.mockResolvedValue(false);

    await expect(
      new DeleteTemplateService(repository).execute('org', 't'),
    ).rejects.toMatchObject({ errorCode: 'template_not_found' });
  });
});
