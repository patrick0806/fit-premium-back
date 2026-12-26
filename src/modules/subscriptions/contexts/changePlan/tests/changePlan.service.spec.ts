import { describe, expect, it, vi } from 'vitest';
import { Plan, SubscriptionStatus } from '@config/database/schema';
import { ChangePlanService, type PlanChange } from '../changePlan.service';

const NOW = new Date('2027-01-10T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function setup({
  plan = Plan.BASIC,
  customStudentLimit = null as number | null,
  status = SubscriptionStatus.ACTIVE,
  trialDays = -1,
  activeStudents = 0,
  missing = false,
} = {}) {
  const subscription = {
    plan,
    customStudentLimit,
    customPriceCents: null,
    status,
    trialEndsAt: new Date(NOW.getTime() + trialDays * DAY),
  };
  const updatePlan = vi.fn();
  const record = vi.fn();
  const locked = {
    tx: 'tx',
    subscription,
    activeStudents,
    catalog: {
      BASIC: { studentLimit: 10, priceCents: 6000 },
      STANDARD: { studentLimit: 30, priceCents: 10000 },
    },
  };
  const service = new ChangePlanService(
    {
      withSubscriptionLock: async (_id: string, work: (l: unknown) => unknown) =>
        work(missing ? null : locked),
      updatePlan,
    } as never,
    { record } as never,
  );
  const run = (change: Omit<PlanChange, 'reason'>) =>
    service.execute('org', { ...change, reason: 'Pedido' }, 'admin', NOW);
  return { run, updatePlan, record };
}

describe('ChangePlanService', () => {
  it.each([
    ['an upgrade', { activeStudents: 10 }, { plan: Plan.STANDARD }],
    ['a downgrade at the exact limit', { plan: Plan.STANDARD, activeStudents: 10 }, { plan: Plan.BASIC }],
    ['a trial that has ended', { status: SubscriptionStatus.TRIAL }, { plan: Plan.STANDARD }],
  ])('accepts %s', async (_case, state, change) => {
    const { run, updatePlan } = setup(state);

    await run(change);

    expect(updatePlan).toHaveBeenCalledWith('tx', 'org', {
      plan: change.plan,
      customStudentLimit: null,
      customPriceCents: null,
    });
  });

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
    ['a smaller plan', { plan: Plan.STANDARD, activeStudents: 11 }, { plan: Plan.BASIC }, 'plan_limit_exceeded'],
    ['a smaller Business', { plan: Plan.BUSINESS, customStudentLimit: 80, activeStudents: 60 }, { plan: Plan.BUSINESS, studentLimit: 50 }, 'plan_limit_exceeded'],
    ['a trial in progress', { status: SubscriptionStatus.TRIAL, trialDays: 1 }, { plan: Plan.STANDARD }, 'trial_in_progress'],
  ])('refuses %s and writes nothing', async (_case, state, change, errorCode) => {
    const { run, updatePlan, record } = setup(state);

    await expect(run(change)).rejects.toMatchObject({ status: 409, errorCode });
    expect(updatePlan).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('does nothing, and records nothing, for the current values', async () => {
    const { run, updatePlan, record } = setup({ activeStudents: 12 });

    await run({ plan: Plan.BASIC });

    expect(updatePlan).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('does not find a missing organization', async () => {
    await expect(setup({ missing: true }).run({ plan: Plan.BASIC })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('fails when the record cannot be written, inside the transaction', async () => {
    const { run, record } = setup();
    record.mockRejectedValue(new Error('audit down'));

    await expect(run({ plan: Plan.STANDARD })).rejects.toThrow('audit down');
  });
});
