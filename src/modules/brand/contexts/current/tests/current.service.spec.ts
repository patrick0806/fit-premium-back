import { describe, expect, it, vi } from 'vitest';
import type { BrandsRepository } from '@shared/repository';
import { CurrentBrandService } from '../current.service';

const run = (records: object | null) =>
  new CurrentBrandService({
    findByOrganizationId: vi.fn().mockResolvedValue(records),
  } as unknown as BrandsRepository).execute('org');

describe('CurrentBrandService', () => {
  it('gives the defaults before the first edition', async () => {
    const view = await run({
      organizationName: 'Ana Souza Personal',
      organizationSlug: 'ana-souza-personal',
      brand: null,
      page: null,
    });

    expect(view).toMatchObject({
      brand: {
        name: 'Ana Souza Personal',
        logoImageId: null,
        primaryColor: '#F97316',
        secondaryColor: '#18181B',
      },
      template: 'MODERN',
      slug: 'ana-souza-personal',
      published: false,
      missing: ['logo', 'whatsapp', 'description'],
    });
    expect(view.content.offers).toEqual([]);
  });

  it('does not find a missing organization', async () => {
    await expect(run(null)).rejects.toMatchObject({ status: 404 });
  });
});
