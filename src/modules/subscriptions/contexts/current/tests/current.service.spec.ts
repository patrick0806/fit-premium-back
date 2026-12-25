import { describe, expect, it, vi } from 'vitest';
import { Plan, SubscriptionStatus } from '@config/database/schema';
import type { SubscriptionsRepository } from '@shared/repository';
import type { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { CurrentSubscriptionService } from '../current.service';

const trialEndsAt = new Date('2027-01-08T12:00:00.000Z');

function run({ active = 3, blocked = false, found = true } = {}) {
  const repository = {
    findWithActiveStudents: vi.fn().mockResolvedValue(
      found
        ? {
            subscription: {
              plan: Plan.BASIC,
              status: SubscriptionStatus.TRIAL,
              trialEndsAt,
            },
            activeStudents: active,
          }
        : null,
    ),
  };
  const service = new CurrentSubscriptionService(
    repository as unknown as SubscriptionsRepository,
    { isBlocked: () => blocked } as unknown as SubscriptionAccessService,
  );
  return { repository, result: service.execute('org') };
}

describe('CurrentSubscriptionService', () => {
  it('returns plan, status and seats of the organization', async () => {
    const { repository, result } = run();

    await expect(result).resolves.toEqual({
      plan: 'BASIC',
      status: 'TRIAL',
      trialEndsAt: '2027-01-08T12:00:00.000Z',
      blocked: false,
      students: { active: 3, limit: 10, available: 7 },
    });
    expect(repository.findWithActiveStudents).toHaveBeenCalledWith('org');
  });

  it('says when the organization is blocked', async () => {
    await expect(run({ blocked: true }).result).resolves.toMatchObject({
      blocked: true,
    });
  });

  it('never gives negative seats', async () => {
    await expect(run({ active: 12 }).result).resolves.toMatchObject({
      students: { active: 12, limit: 10, available: 0 },
    });
  });

  it('does not find a missing subscription', async () => {
    await expect(run({ found: false }).result).rejects.toMatchObject({
      status: 404,
    });
  });
});
