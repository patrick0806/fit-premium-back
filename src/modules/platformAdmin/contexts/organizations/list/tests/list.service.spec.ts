import { describe, expect, it, vi } from 'vitest';
import { ListOrganizationsService } from '../list.service';

describe('ListOrganizationsService', () => {
  it('paginates and describes each organization, blocked included', async () => {
    const list = vi.fn().mockResolvedValue({
      total: 21,
      rows: [
        {
          id: 'o1',
          name: 'Ana Personal',
          ownerName: 'Ana',
          emailVerified: false,
          createdAt: new Date('2027-01-01T00:00:00Z'),
          activeStudents: 12,
          subscription: {
            plan: 'BUSINESS',
            customStudentLimit: 80,
            status: 'ACTIVE',
          },
        },
      ],
    });
    const service = new ListOrganizationsService(
      { list } as never,
      { catalog: () => Promise.resolve({}) } as never,
      { isBlocked: () => true } as never,
    );
    const result = await service.execute({ search: '', page: 2, pageSize: 20 });

    expect(list).toHaveBeenCalledWith({
      search: undefined,
      page: 2,
      pageSize: 20,
    });
    expect(result).toMatchObject({
      totalElements: 21,
      totalPages: 2,
      content: [
        {
          status: 'ACTIVE',
          blocked: true,
          emailVerified: false,
          seats: { active: 12, limit: 80, available: 68 },
        },
      ],
    });
  });
});
