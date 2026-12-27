import { describe, expect, it, vi } from 'vitest';
import { HEALTH_CONSENT_VERSION } from '@shared/constants/legal';
import type { MeasurementsRepository } from '@shared/repository';
import { HealthConsentService } from '../consent.service';

const student = {
  kind: 'student' as const,
  id: 'student',
  organizationId: 'org', anamnesisOnly: false,
};

describe('HealthConsentService', () => {
  const repository = { accept: vi.fn(), withdraw: vi.fn() };
  const service = new HealthConsentService(
    repository as unknown as MeasurementsRepository,
  );

  it('keeps the version read, and refuses an old one', async () => {
    await expect(service.accept(student, '2020-01-01')).rejects.toMatchObject({
      response: { errorCode: 'legal_outdated' },
    });
    expect(repository.accept).not.toHaveBeenCalled();

    await service.accept(student, HEALTH_CONSENT_VERSION);
    expect(repository.accept).toHaveBeenCalledWith(
      'org',
      'student',
      HEALTH_CONSENT_VERSION,
    );
  });

  it('withdraws only their own', async () => {
    await service.withdraw(student);

    expect(repository.withdraw).toHaveBeenCalledWith('org', 'student');
  });
});
