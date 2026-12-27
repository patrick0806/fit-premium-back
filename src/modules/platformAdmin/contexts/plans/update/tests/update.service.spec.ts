import { describe, expect, it, vi } from 'vitest';
import { updateCatalogSchema } from '../../plans.schema';
import { UpdateCatalogService } from '../update.service';

const catalog = {
  FREE: { studentLimit: 1, priceCents: 0 as const },
  BASIC: { studentLimit: 10, priceCents: 6000 },
  STANDARD: { studentLimit: 30, priceCents: 10000 },
};
const next = (
  basic: object = {},
  standard: object = {},
  free: object = {},
) => ({
  FREE: { ...catalog.FREE, ...free },
  BASIC: { ...catalog.BASIC, ...basic },
  STANDARD: { ...catalog.STANDARD, ...standard },
});

function setup(above: string[] = []) {
  const save = vi.fn();
  const organizationsAbove = vi.fn().mockResolvedValue(above);
  const record = vi.fn();
  const service = new UpdateCatalogService(
    {
      withCatalogLock: (work: (locked: unknown) => unknown) =>
        work({ tx: 'tx', catalog, organizationsAbove, save }),
    } as never,
    { record } as never,
  );
  return { service, save, organizationsAbove, record };
}

describe('UpdateCatalogService', () => {
  it('saves what changed and records both values', async () => {
    const { service, save, organizationsAbove, record } = setup();

    await service.execute(next({ studentLimit: 15 }), 'admin');

    expect(save).toHaveBeenCalledExactlyOnceWith('BASIC', {
      studentLimit: 15,
      priceCents: 6000,
    });
    expect(organizationsAbove).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledWith(
      {
        actorUserId: 'admin',
        actorOrigin: 'admin',
        action: 'plans.changed',
        before: catalog,
        after: next({ studentLimit: 15 }),
      },
      'tx',
    );
  });

  it('refuses a cut with organizations above it, saying how many', async () => {
    const { service, save, record } = setup(['a', 'b']);

    await expect(
      service.execute(next({}, { studentLimit: 20 }), 'admin'),
    ).rejects.toMatchObject({
      errorCode: 'plan_limit_below_usage',
      response: {
        details: [{ additionalProperties: [{ organizations: 2 }] }],
      },
    });
    expect(save).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('writes and records nothing for the current values', async () => {
    const { service, save, record } = setup();

    await service.execute(next(), 'admin');

    expect(save).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it.each([
    ['a zero limit', next({ studentLimit: 0 })],
    ['a negative price', next({ priceCents: -1 })],
    ['a Standard that is not larger', next({ studentLimit: 30 })],
    ['a Basic that is not above the free plan', next({ studentLimit: 1 })],
    ['a price on the free plan', next({}, {}, { priceCents: 100 })],
  ])('refuses %s', (_case, values) => {
    expect(updateCatalogSchema.safeParse(values).success).toBe(false);
  });
});
