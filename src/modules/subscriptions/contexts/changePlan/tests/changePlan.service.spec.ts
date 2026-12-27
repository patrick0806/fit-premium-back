import { describe, expect, it, vi } from 'vitest';
import { Plan, SubscriptionStatus } from '@config/database/schema';
import { ChangePlanService, type PlanChange } from '../changePlan.service';

function setup({
  plan = Plan.BASIC,
  customStudentLimit = null as number | null,
  status = SubscriptionStatus.ACTIVE,
  activeStudents = 0,
  missing = false,
} = {}) {
  const subscription = {
    plan,
    customStudentLimit,
    customPriceCents: null,
    status,
  };
  const updatePlan = vi.fn();
  const record = vi.fn();
  const locked = {
    tx: 'tx',
    subscription,
    activeStudents,
    catalog: {
      FREE: { studentLimit: 1, priceCents: 0 },
      BASIC: { studentLimit: 10, priceCents: 6000 },
      STANDARD: { studentLimit: 30, priceCents: 10000 },
    },
  };
  const service = new ChangePlanService(
    {
      withSubscriptionLock: async (
        _id: string,
        work: (l: unknown) => unknown,
      ) => work(missing ? null : locked),
      updatePlan,
    } as never,
    { record } as never,
  );
  const run = (change: Omit<PlanChange, 'reason'>) =>
    service.execute('org', { ...change, reason: 'Pedido' }, 'admin');
  return { run, updatePlan, record };
}

describe('ChangePlanService', () => {
  it.each([
    ['an upgrade', { activeStudents: 10 }, { plan: Plan.STANDARD }],
    [
      'a downgrade at the exact limit',
      { plan: Plan.STANDARD, activeStudents: 10 },
      { plan: Plan.BASIC },
    ],
  ])('accepts %s', async (_case, state, change) => {
    const { run, updatePlan } = setup(state);

    await run(change);

    expect(updatePlan).toHaveBeenCalledWith('tx', 'org', {
      plan: change.plan,
      customStudentLimit: null,
      customPriceCents: null,
      status: SubscriptionStatus.ACTIVE,
    });
  });

  it.each([
    [
      'a free account gets a paid plan',
      Plan.FREE,
      SubscriptionStatus.FREE,
      Plan.BASIC,
      SubscriptionStatus.ACTIVE,
    ],
    [
      'a paid account goes to the free plan',
      Plan.BASIC,
      SubscriptionStatus.ACTIVE,
      Plan.FREE,
      SubscriptionStatus.FREE,
    ],
    [
      'a suspension stays',
      Plan.FREE,
      SubscriptionStatus.SUSPENDED,
      Plan.BASIC,
      SubscriptionStatus.SUSPENDED,
    ],
  ])(
    'keeps the status in step: %s',
    async (_case, plan, status, next, expected) => {
      const { run, updatePlan } = setup({ plan, status });

      await run({ plan: next });

      expect(updatePlan).toHaveBeenCalledWith(
        'tx',
        'org',
        expect.objectContaining({ plan: next, status: expected }),
      );
    },
  );

  it('records who, the values before and after, and the reason', async () => {
    const { run, record } = setup();

    await run({ plan: Plan.BUSINESS, studentLimit: 80 });

    expect(record).toHaveBeenCalledWith(
      {
        actorUserId: 'admin',
        actorOrigin: 'admin',
        action: 'organization.plan_changed',
        organizationId: 'org',
        before: { plan: 'BASIC', studentLimit: 10, priceCents: 6000 },
        after: { plan: 'BUSINESS', studentLimit: 80, priceCents: null },
        reason: 'Pedido',
      },
      'tx',
    );
  });

  it.each([
    [
      'a smaller plan',
      { plan: Plan.STANDARD, activeStudents: 11 },
      { plan: Plan.BASIC },
      'plan_limit_exceeded',
    ],
    [
      'a smaller Business',
      { plan: Plan.BUSINESS, customStudentLimit: 80, activeStudents: 60 },
      { plan: Plan.BUSINESS, studentLimit: 50 },
      'plan_limit_exceeded',
    ],
    [
      'the free plan with two students',
      { activeStudents: 2 },
      { plan: Plan.FREE },
      'plan_limit_exceeded',
    ],
  ])(
    'refuses %s and writes nothing',
    async (_case, state, change, errorCode) => {
      const { run, updatePlan, record } = setup(state);

      await expect(run(change)).rejects.toMatchObject({
        status: 409,
        errorCode,
      });
      expect(updatePlan).not.toHaveBeenCalled();
      expect(record).not.toHaveBeenCalled();
    },
  );

  it('does nothing, and records nothing, for the current values', async () => {
    const { run, updatePlan, record } = setup({ activeStudents: 12 });

    await run({ plan: Plan.BASIC });

    expect(updatePlan).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('does not find a missing organization', async () => {
    await expect(
      setup({ missing: true }).run({ plan: Plan.BASIC }),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('fails when the record cannot be written, inside the transaction', async () => {
    const { run, record } = setup();
    record.mockRejectedValue(new Error('audit down'));

    await expect(run({ plan: Plan.STANDARD })).rejects.toThrow('audit down');
  });
});
