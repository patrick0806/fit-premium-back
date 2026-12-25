import { describe, expect, it } from 'vitest';
import { BrandIdentityService } from '../identity.service';
import { fakeBrand, LOGO } from '../../tests/fakeBrand';

describe('BrandIdentityService', () => {
  it('gives only the brand, with nothing of the page or the organization', async () => {
    const fake = fakeBrand({
      brand: { logoImageId: LOGO },
      page: { slug: 'ana' },
    });

    const identity = await new BrandIdentityService(fake.repository).execute(
      'org',
    );

    expect(identity).toEqual({
      name: 'Ana',
      logoImageId: LOGO,
      primaryColor: '#F97316',
      secondaryColor: '#18181B',
    });
  });

  it('does not find a missing organization', async () => {
    const fake = fakeBrand({ found: false });

    await expect(
      new BrandIdentityService(fake.repository).execute('org'),
    ).rejects.toMatchObject({
      status: 404,
    });
  });
});
