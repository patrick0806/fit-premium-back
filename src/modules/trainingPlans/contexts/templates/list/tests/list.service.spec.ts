import { describe, expect, it } from 'vitest';
import { fakePlans } from '../../../tests/fakePlans';
import { ListTemplatesService } from '../list.service';

describe('ListTemplatesService', () => {
  it('pages the templates of the organization', async () => {
    const { repository, mocks } = fakePlans();
    mocks.listTemplates.mockResolvedValue({
      total: 3,
      rows: [
        {
          id: 't',
          name: 'A',
          updatedAt: new Date('2027-01-01T00:00:00Z'),
          workoutCount: 2,
          exerciseCount: 5,
        },
      ],
    });

    const result = await new ListTemplatesService(repository).execute('org', {
      search: '',
      page: 1,
      pageSize: 2,
    });

    expect(mocks.listTemplates).toHaveBeenCalledWith('org', {
      search: undefined,
      page: 1,
      pageSize: 2,
    });
    expect(result).toMatchObject({
      totalElements: 3,
      totalPages: 2,
      content: [{ id: 't', updatedAt: '2027-01-01T00:00:00.000Z', exerciseCount: 5 }],
    });
  });
});
