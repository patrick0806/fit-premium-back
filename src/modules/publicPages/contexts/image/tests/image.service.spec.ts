import { describe, expect, it, vi } from 'vitest';
import type { BrandsRepository } from '@shared/repository';
import type { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { PublicImageService } from '../image.service';

const ID = '00000000-0000-4000-8000-000000000001';

function run(id: string, { blocked = false, exists = true } = {}) {
  const service = new PublicImageService(
    {
      findImage: vi
        .fn()
        .mockResolvedValue(exists ? { id: ID, organizationId: 'org' } : null),
    } as unknown as BrandsRepository,
    {
      isOrganizationBlocked: async () => blocked,
    } as unknown as SubscriptionAccessService,
  );
  return service.execute(id);
}

describe('PublicImageService', () => {
  it('gives the key of the file', async () => {
    await expect(run(ID)).resolves.toBe(`organizations/org/brand/${ID}.webp`);
  });

  it.each([
    ['unknown', ID, { exists: false }],
    ['blocked', ID, { blocked: true }],
    ['not an id', '../x', {}],
  ])('answers 404 for %s', async (_case, id, options) => {
    await expect(run(id, options)).rejects.toMatchObject({ status: 404 });
  });
});
