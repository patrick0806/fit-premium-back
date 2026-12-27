import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import type { OrganizationsRepository } from '@shared/repository';
import { CurrentOrganizationService } from '../current.service';

const repository = { findById: vi.fn() };
const deletions = { scheduledFor: vi.fn() };
const service = new CurrentOrganizationService(
  repository as unknown as OrganizationsRepository,
  { getOrThrow: () => 'https://app.test/' } as never,
  deletions as never,
);

describe('CurrentOrganizationService', () => {
  beforeEach(() => vi.resetAllMocks());

  it('returns the public fields of the organization of the tenant', async () => {
    repository.findById.mockResolvedValue({
      id: 'org-1',
      name: 'Ana Souza Personal',
      cnpj: '11222333000181',
      slug: 'abc123abc123',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(service.execute('org-1')).resolves.toEqual({
      id: 'org-1',
      name: 'Ana Souza Personal',
      cnpj: '11222333000181',
      studentAccessAddress: 'https://app.test/p/abc123abc123/aluno',
      studentAddressChangedAt: null,
      deletionScheduledFor: null,
    });
    expect(repository.findById).toHaveBeenCalledWith('org-1');
  });

  it('answers 404 when the organization does not exist', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.execute('org-1')).rejects.toThrow(NotFoundException);
  });
});
