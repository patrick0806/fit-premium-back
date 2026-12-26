import { describe, expect, it, vi } from 'vitest';
import { Plan, SubscriptionStatus } from '@config/database/schema';
import type {
  PlansRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import type { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { CurrentSubscriptionService } from '../current.service';

const trialEndsAt = new Date('2027-01-08T12:00:00.000Z');
const catalog = {
  BASIC: { studentLimit: 10, priceCents: 6000 },
  STANDARD: { studentLimit: 30, priceCents: 10000 },
};

function run({
  active = 3,
  blocked = false,
  found = true,
  plan = Plan.BASIC,
  customStudentLimit = null as number | null,
  customPriceCents = null as number | null,
} = {}) {
  const repository = {
    findWithActiveStudents: vi.fn().mockResolvedValue(
      found
        ? {
            subscription: {
              plan,
              customStudentLimit,
              customPriceCents,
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
    { catalog: async () => catalog } as unknown as PlansRepository,
    { isBlocked: () => blocked } as unknown as SubscriptionAccessService,
  );
  return { repository, result: service.execute('org') };
}

describe('CurrentSubscriptionService', () => {
  it('returns plan, status, seats and prices of the organization', async () => {
    const { repository, result } = run();

    await expect(result).resolves.toEqual({
      plan: 'BASIC',
      status: 'TRIAL',
      trialEndsAt: '2027-01-08T12:00:00.000Z',
      blocked: false,
      students: { active: 3, limit: 10, available: 7 },
      priceCents: 6000,
      plans: [
        { plan: 'BASIC', studentLimit: 10, priceCents: 6000 },
        { plan: 'STANDARD', studentLimit: 30, priceCents: 10000 },
      ],
    });
    expect(repository.findWithActiveStudents).toHaveBeenCalledWith('org');
  });

  it.each([
    ['without a price', null],
    ['with a price', 45000],
  ])('answers the negotiated limit of a Business %s', async (_case, price) => {
    const { result } = run({
      plan: Plan.BUSINESS,
      customStudentLimit: 80,
      customPriceCents: price,
      active: 60,
    });

    await expect(result).resolves.toMatchObject({
      plan: 'BUSINESS',
      students: { active: 60, limit: 80, available: 20 },
      priceCents: price,
    });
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
