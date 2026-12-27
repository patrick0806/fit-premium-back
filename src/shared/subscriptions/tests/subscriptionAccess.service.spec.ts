import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionStatus } from '@config/database/schema';
import type { SubscriptionsRepository } from '@shared/repository';
import { SubscriptionAccessService } from '../subscriptionAccess.service';

const findByOrganizationId = vi.fn();
const repository = {
  findByOrganizationId,
} as unknown as SubscriptionsRepository;
const service = () => new SubscriptionAccessService(repository);
const suspended = { status: SubscriptionStatus.SUSPENDED };
const required = { status: 402, errorCode: 'subscription_required' };

beforeEach(() => findByOrganizationId.mockReset());

describe('SubscriptionAccessService', () => {
  it('refuses a blocked organization with 402', async () => {
    findByOrganizationId.mockResolvedValue(suspended);

    await expect(
      service().assertOrganizationAllowed('org'),
    ).rejects.toMatchObject(required);
    expect(findByOrganizationId).toHaveBeenCalledWith('org');
  });

  it('allows a free one', async () => {
    findByOrganizationId.mockResolvedValue({
      status: SubscriptionStatus.FREE,
    });

    await expect(
      service().assertOrganizationAllowed('org'),
    ).resolves.toBeUndefined();
  });

  it('fails closed without a subscription', async () => {
    findByOrganizationId.mockResolvedValue(null);

    await expect(
      service().assertOrganizationAllowed('org'),
    ).rejects.toMatchObject(required);
  });
});
