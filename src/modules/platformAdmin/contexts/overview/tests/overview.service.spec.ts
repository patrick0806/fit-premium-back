import { describe, expect, it } from 'vitest';
import { OverviewService } from '../overview.service';

const NOW = new Date('2027-03-10T12:00:00Z');
const catalog = {
  BASIC: { studentLimit: 10, priceCents: 6000 },
  STANDARD: { studentLimit: 30, priceCents: 10000 },
};
const row = (
  id: string,
  createdAt: string,
  activeStudents: number,
  subscription: object = {},
) => ({
  id,
  name: id,
  ownerName: 'Ana',
  emailVerified: true,
  createdAt: new Date(createdAt),
  activeStudents,
  subscription: {
    plan: 'BASIC',
    status: 'TRIAL',
    trialEndsAt: new Date('2027-04-01T00:00:00Z'),
    customStudentLimit: null,
    ...subscription,
  },
});

const run = (rows: unknown[]) =>
  new OverviewService(
    { all: () => Promise.resolve(rows) } as never,
    { catalog: () => Promise.resolve(catalog) } as never,
    { isBlocked: () => false } as never,
  ).execute(NOW);

describe('OverviewService', () => {
  it('counts by situation, plan, month and usage', async () => {
    const result = await run([
      // 1 March 01:00 UTC is still February in Brasília.
      row('a', '2027-03-01T01:00:00Z', 10),
      row('b', '2027-03-05T12:00:00Z', 4),
      row('c', '2026-10-15T12:00:00Z', 0, {
        trialEndsAt: new Date('2027-01-01T00:00:00Z'),
      }),
      row('d', '2025-01-01T12:00:00Z', 0, { status: 'ACTIVE', plan: 'STANDARD' }),
    ]);

    expect(result).toMatchObject({
      organizations: 4,
      byStatus: { TRIAL: 2, TRIAL_ENDED: 1, ACTIVE: 1, EXPIRED: 0 },
      byPlan: { BASIC: 3, STANDARD: 1, BUSINESS: 0 },
      newInLast30Days: 2,
      activeStudents: 14,
      atOrAboveLimit: 1,
    });
    expect(result.newByMonth).toEqual(
      ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03'].map(
        (month) => ({
          month,
          organizations: { '2026-10': 1, '2027-02': 1, '2027-03': 1 }[month] ?? 0,
        }),
      ),
    );
  });

  it('keeps five recent ones and answers zeros for an empty platform', async () => {
    const many = Array.from({ length: 7 }, (_, i) =>
      row(`o${i}`, '2027-03-01T12:00:00Z', 0),
    );
    expect((await run(many)).recent).toHaveLength(5);
    expect(await run([])).toMatchObject({
      organizations: 0,
      activeStudents: 0,
      atOrAboveLimit: 0,
      recent: [],
    });
  });
});
