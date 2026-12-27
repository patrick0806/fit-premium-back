import { ConflictException, Injectable } from '@nestjs/common';
import { HEALTH_CONSENT_VERSION } from '@shared/constants/legal';
import { MeasurementsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';

/** Only the student gives or takes back the consent. */
@Injectable()
export class HealthConsentService {
  constructor(private readonly measurements: MeasurementsRepository) {}

  async accept({ organizationId, id }: StudentPrincipal, version: string) {
    if (version !== HEALTH_CONSENT_VERSION) {
      throw new ConflictException('The text changed', {
        errorCode: 'legal_outdated',
      });
    }
    await this.measurements.accept(organizationId, id, version);
  }

  withdraw({ organizationId, id }: StudentPrincipal) {
    return this.measurements.withdraw(organizationId, id);
  }
}
