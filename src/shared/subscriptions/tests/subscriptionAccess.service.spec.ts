import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionStatus } from '@config/database/schema';
import type { SubscriptionsRepository } from '@shared/repository';
import { SubscriptionAccessService } from '../subscriptionAccess.service';

const findByOrganizationId = vi.fn();
const repository = {
  findByOrganizationId,
} as unknown as SubscriptionsRepository;
const service = (from: string) =>
  new SubscriptionAccessService(
    repository,
    new ConfigService({ SUBSCRIPTION_ENFORCED_FROM: from }),
  );
const ON = '2020-01-01T00:00:00Z';
const ended = { status: SubscriptionStatus.EXPIRED, trialEndsAt: new Date(0) };
const required = { status: 402, errorCode: 'subscription_required' };

beforeEach(() => findByOrganizationId.mockReset());

describe('SubscriptionAccessService', () => {
  it.each(['', '2999-01-01T00:00:00Z'])(
    'does not read the database while blocking is off (%s)',
    async (from) => {
      await expect(
        service(from).assertOrganizationAllowed('org'),
      ).resolves.toBeUndefined();
      expect(findByOrganizationId).not.toHaveBeenCalled();
    },
  );

  it('refuses a blocked organization with 402', async () => {
    findByOrganizationId.mockResolvedValue(ended);

    await expect(
      service(ON).assertOrganizationAllowed('org'),
    ).rejects.toMatchObject(required);
    expect(findByOrganizationId).toHaveBeenCalledWith('org');
  });

  it('allows an active one', async () => {
    findByOrganizationId.mockResolvedValue({
      ...ended,
      status: SubscriptionStatus.ACTIVE,
    });

    await expect(
      service(ON).assertOrganizationAllowed('org'),
    ).resolves.toBeUndefined();
  });

  it('fails closed without a subscription', async () => {
    findByOrganizationId.mockResolvedValue(null);

    await expect(
      service(ON).assertOrganizationAllowed('org'),
    ).rejects.toMatchObject(required);
  });
});
