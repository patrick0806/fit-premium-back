import { vi, type Mock } from 'vitest';
import {
  PageTemplate,
  type Brand,
  type CoachPage,
} from '@config/database/schema';
import type { BrandsRepository } from '@shared/repository';
import type { LockedBrand } from '@shared/repository/brands.repository';

export const LOGO = '00000000-0000-4000-8000-000000000001';
export const content = {
  presentation: { description: 'Sobre' },
  contact: { whatsapp: '11987654321' },
};

export interface FakeBrand {
  repository: BrandsRepository;
  locked: {
    saveBrand: Mock;
    savePage: Mock;
    insertImage: Mock;
    deleteImages: Mock;
    countImages: Mock;
  };
}

/** A locked organization with its rows, as they are after the first write. */
export function fakeBrand({
  brand = {} as Partial<Brand>,
  page = {} as Partial<CoachPage>,
  images = [LOGO],
  imageCount = 0,
  unused = [] as string[],
  found = true,
} = {}): FakeBrand {
  const rows = {
    organizationName: 'Ana Souza Personal',
    organizationSlug: 'ana-souza-personal',
    brand: {
      organizationId: 'org',
      name: 'Ana',
      logoImageId: null,
      primaryColor: '#F97316',
      secondaryColor: '#18181B',
      ...brand,
    } as Brand,
    page: {
      organizationId: 'org',
      template: PageTemplate.MODERN,
      content: {},
      publishedAt: null,
      ...page,
    } as CoachPage,
  };
  const locked = {
    ...rows,
    existingImages: vi.fn(async (ids: string[]) =>
      ids.filter((id) => images.includes(id)),
    ),
    saveBrand: vi.fn(async (values) => ({ ...rows.brand, ...values })),
    savePage: vi.fn(async (values) => ({ ...rows.page, ...values })),
    countImages: vi.fn(async () => imageCount),
    insertImage: vi.fn(),
    deleteImages: vi.fn(async () => unused),
  };
  const repository = {
    withBrandLock: vi.fn(
      async (_org: string, work: (l: LockedBrand | null) => unknown) =>
        work(found ? (locked as unknown as LockedBrand) : null),
    ),
    findByOrganizationId: vi.fn(async () => (found ? rows : null)),
  };
  return { repository: repository as unknown as BrandsRepository, locked };
}
