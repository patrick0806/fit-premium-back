import { describe, expect, it, vi } from 'vitest';
import type { PlansRepository } from '@shared/repository';
import { PublicPlansService } from '../plans.service';

const catalog = {
  STANDARD: { studentLimit: 30, priceCents: 10000, updatedBy: 'admin-1' },
  BASIC: { studentLimit: 10, priceCents: 6000, updatedBy: 'admin-1' },
  FREE: { studentLimit: 1, priceCents: 0, updatedBy: 'admin-1' },
  BUSINESS: { studentLimit: 99, priceCents: 99900 },
};

const service = new PublicPlansService({
  catalog: vi.fn().mockResolvedValue(catalog),
} as unknown as PlansRepository);

describe('PublicPlansService', () => {
  it('gives Free, Basic and Standard with only limit and price', async () => {
    expect(await service.execute()).toStrictEqual({
      plans: [
        { plan: 'FREE', studentLimit: 1, priceCents: 0 },
        { plan: 'BASIC', studentLimit: 10, priceCents: 6000 },
        { plan: 'STANDARD', studentLimit: 30, priceCents: 10000 },
      ],
    });
  });
});
