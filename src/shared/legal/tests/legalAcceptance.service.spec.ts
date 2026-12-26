import { describe, expect, it, vi } from 'vitest';
import { LegalDocument } from '@config/database/schema';
import { LEGAL_VERSIONS } from '@shared/constants/legal';
import { currentDocuments } from '../documents';
import { LegalAcceptanceService } from '../legalAcceptance.service';

const NOW = new Date('2026-03-01T10:00:00Z');
const person = { userId: 'u1' };

function setup(accepted: { document: LegalDocument; version: string }[] = []) {
  const repository = {
    findByPerson: vi.fn().mockResolvedValue(accepted),
    insert: vi.fn(),
  };
  return {
    repository,
    service: new LegalAcceptanceService(repository as never),
  };
}

describe('LegalAcceptanceService', () => {
  it('asks for both documents of who never accepted', async () => {
    const { repository, service } = setup();

    await expect(service.pending(person)).resolves.toEqual(currentDocuments());
    expect(repository.findByPerson).toHaveBeenCalledWith(person);
  });

  it('asks only for the document whose version changed', async () => {
    const { service } = setup([
      { document: LegalDocument.TERMS, version: '2020-01-01' },
      {
        document: LegalDocument.PRIVACY_POLICY,
        version: LEGAL_VERSIONS.PRIVACY_POLICY,
      },
    ]);

    await expect(service.pending(person)).resolves.toEqual([
      { document: 'TERMS', version: LEGAL_VERSIONS.TERMS },
    ]);
  });

  it('records the current versions for that person', async () => {
    const { repository, service } = setup();

    await service.accept(person, currentDocuments(), NOW);

    expect(repository.insert).toHaveBeenCalledWith(
      person,
      currentDocuments(),
      NOW,
    );
  });

  it('records nothing when one version is outdated', async () => {
    const { repository, service } = setup();

    await expect(
      service.accept(person, [
        currentDocuments()[0],
        { document: LegalDocument.PRIVACY_POLICY, version: '2020-01-01' },
      ]),
    ).rejects.toMatchObject({ status: 409, errorCode: 'legal_outdated' });
    expect(repository.insert).not.toHaveBeenCalled();
  });
});
