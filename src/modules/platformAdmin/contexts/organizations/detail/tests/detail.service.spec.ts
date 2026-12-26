import { describe, expect, it, vi } from 'vitest';
import { OrganizationDetailService } from '../detail.service';

const row = {
  id: 'o1',
  name: 'Ana Personal',
  cnpj: null,
  ownerName: 'Ana',
  ownerEmail: 'ana@example.com',
  ownerPhoneNumber: null,
  emailVerified: true,
  createdAt: new Date('2027-01-01T00:00:00Z'),
  activeStudents: 4,
  subscription: {
    plan: 'BASIC',
    status: 'TRIAL',
    trialEndsAt: new Date('2027-02-01T00:00:00Z'),
    customStudentLimit: null,
    customPriceCents: null,
  },
};

function setup(found: unknown = row) {
  const record = vi.fn();
  const service = new OrganizationDetailService(
    {
      findById: () => Promise.resolve(found),
      studentCounts: () => Promise.resolve({ ACTIVE: 4, PENDING: 3, SUSPENDED: 2 }),
    } as never,
    {
      catalog: () =>
        Promise.resolve({ BASIC: { studentLimit: 10, priceCents: 6000 } }),
    } as never,
    { isBlocked: () => false } as never,
    { record } as never,
  );
  const run = () =>
    service.execute('o1', 'admin', new Date('2027-01-10T00:00:00Z'));
  return { run, record };
}

describe('OrganizationDetailService', () => {
  it('answers the owner and only counts of students, and records the view', async () => {
    const { run, record } = setup();

    await expect(run()).resolves.toMatchObject({
      owner: { name: 'Ana', email: 'ana@example.com', emailVerified: true },
      status: 'TRIAL',
      priceCents: 6000,
      seats: { active: 4, limit: 10, available: 6 },
      students: { active: 4, pending: 3, suspended: 2 },
    });
    expect(record).toHaveBeenCalledWith({
      actorUserId: 'admin',
      actorOrigin: 'admin',
      action: 'organization.viewed',
      organizationId: 'o1',
    });
  });

  it('answers nothing when the view cannot be recorded', async () => {
    const { run, record } = setup();
    record.mockRejectedValue(new Error('audit down'));

    await expect(run()).rejects.toThrow('audit down');
  });

  it('does not find an unknown organization, and records nothing', async () => {
    const { run, record } = setup(null);

    await expect(run()).rejects.toMatchObject({ status: 404 });
    expect(record).not.toHaveBeenCalled();
  });
});
