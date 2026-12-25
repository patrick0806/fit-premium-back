import { describe, expect, it, vi } from 'vitest';
import { Plan } from '@config/database/schema';
import type { SubscriptionsRepository } from '@shared/repository';
import { ChangePlanService } from '../changePlan.service';

function run(from: Plan | null, to: Plan, activeStudents = 0) {
  const updatePlan = vi.fn();
  const repository = {
    withSubscriptionLock: (_org: string, work: (locked: unknown) => unknown) =>
      Promise.resolve(
        work(from && { tx: {}, subscription: { plan: from }, activeStudents }),
      ),
    updatePlan,
  } as unknown as SubscriptionsRepository;
  return {
    updatePlan,
    result: new ChangePlanService(repository).execute('org', to),
  };
}

describe('ChangePlanService', () => {
  it.each([
    ['upgrade', Plan.BASIC, Plan.STANDARD, 10],
    ['downgrade within the limit', Plan.STANDARD, Plan.BASIC, 4],
    ['downgrade at the exact limit', Plan.STANDARD, Plan.BASIC, 10],
  ])('accepts an %s', async (_case, from, to, active) => {
    const { updatePlan, result } = run(from, to, active);

    await result;
    expect(updatePlan).toHaveBeenCalledWith({}, 'org', to);
  });

  it('refuses a downgrade with students in excess', async () => {
    const { updatePlan, result } = run(Plan.STANDARD, Plan.BASIC, 11);

    await expect(result).rejects.toMatchObject({
      status: 409,
      errorCode: 'plan_limit_exceeded',
    });
    expect(updatePlan).not.toHaveBeenCalled();
  });

  it('does nothing for the current plan', async () => {
    const { updatePlan, result } = run(Plan.BASIC, Plan.BASIC, 12);

    await expect(result).resolves.toBeUndefined();
    expect(updatePlan).not.toHaveBeenCalled();
  });

  it('does not find a missing subscription', async () => {
    await expect(run(null, Plan.BASIC).result).rejects.toMatchObject({
      status: 404,
    });
  });
});
