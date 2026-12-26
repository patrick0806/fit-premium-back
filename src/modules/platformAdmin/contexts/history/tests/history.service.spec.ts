import { describe, expect, it, vi } from 'vitest';
import { HistoryService } from '../history.service';

describe('HistoryService', () => {
  it('pages the changes of an organization and of the catalog', async () => {
    const history = vi.fn().mockResolvedValue({ rows: ['r'], total: 11 });
    const service = new HistoryService({ history } as never);

    await expect(
      service.ofOrganization('o1', { page: 2, pageSize: 10 }),
    ).resolves.toEqual({
      page: 2,
      pageSize: 10,
      totalElements: 11,
      totalPages: 2,
      content: ['r'],
    });
    await service.ofCatalog({ page: 1, pageSize: 10 });

    expect(history).toHaveBeenNthCalledWith(1, 'organization.plan_changed', 'o1', { page: 2, pageSize: 10 });
    expect(history).toHaveBeenNthCalledWith(2, 'plans.changed', null, { page: 1, pageSize: 10 });
  });
});
