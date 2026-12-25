import { describe, expect, it, vi } from 'vitest';
import { PublicStudentAccessService } from '../studentAccess.service';

const run = (organization: object | null) =>
  new PublicStudentAccessService(
    { findOpen: vi.fn().mockResolvedValue(organization) } as never,
    {
      findByOrganizationId: vi
        .fn()
        .mockResolvedValue({ brand: null, organizationName: 'Ana' }),
    } as never,
  ).execute('abc123abc123');

describe('PublicStudentAccessService', () => {
  it('returns the brand and no identifier', async () => {
    await expect(run({ id: 'org' })).resolves.toEqual({
      name: 'Ana',
      logoImageId: null,
      primaryColor: '#F97316',
      secondaryColor: '#18181B',
    });
  });

  it('answers an unknown or blocked address with 404', async () => {
    await expect(run(null)).rejects.toMatchObject({ status: 404 });
  });
});
