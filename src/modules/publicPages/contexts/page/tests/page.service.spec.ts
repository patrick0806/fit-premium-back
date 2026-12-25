import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { SubscriptionStatus } from '@config/database/schema';
import type {
  BrandsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { PublicPageService } from '../page.service';

const found = {
  brand: {
    organizationId: 'org',
    name: 'Ana',
    logoImageId: null,
    primaryColor: '#000000',
    secondaryColor: '#FFFFFF',
  },
  page: { organizationId: 'org', slug: 'ana', template: 'BOLD', content: {} },
};

function run(
  slug = 'ana',
  status = SubscriptionStatus.ACTIVE,
  page: object | null = found,
) {
  const findPublishedBySlug = vi.fn().mockResolvedValue(page);
  const access = new SubscriptionAccessService(
    {
      findByOrganizationId: vi
        .fn()
        .mockResolvedValue({ status, trialEndsAt: new Date(0) }),
    } as unknown as SubscriptionsRepository,
    new ConfigService({ SUBSCRIPTION_ENFORCED_FROM: '2020-01-01T00:00:00Z' }),
  );
  const service = new PublicPageService(
    { findPublishedBySlug } as unknown as BrandsRepository,
    access,
  );
  return { findPublishedBySlug, result: service.execute(slug) };
}

describe('PublicPageService', () => {
  it.each([SubscriptionStatus.ACTIVE, SubscriptionStatus.CANCELED])(
    'gives brand, template and content of a %s organization, and no id',
    async (status) => {
      const body = await run('ana', status).result;

      expect(Object.keys(body)).toEqual(['brand', 'template', 'content']);
      expect(body.brand).not.toHaveProperty('organizationId');
      expect(JSON.stringify(body)).not.toContain('"org"');
    },
  );

  it.each([
    ['unknown or unpublished', 'ana', SubscriptionStatus.ACTIVE, null],
    ['blocked', 'ana', SubscriptionStatus.EXPIRED, found],
    ['malformed', 'Ana Souza', SubscriptionStatus.ACTIVE, found],
  ])('answers the same 404 for %s', async (_case, slug, status, page) => {
    await expect(run(slug, status, page).result).rejects.toMatchObject({
      status: 404,
      message: 'Page not found',
    });
  });

  it('does not query a malformed address', async () => {
    const { findPublishedBySlug, result } = run('a b');

    await expect(result).rejects.toThrow();
    expect(findPublishedBySlug).not.toHaveBeenCalled();
  });
});
