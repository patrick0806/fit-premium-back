import { Injectable } from '@nestjs/common';
import type { Organization } from '@config/database/schema';
import { OrganizationsRepository } from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

/** 12 hexadecimal characters, as the database generates it. */
export const ACCESS_CODE_PATTERN = /^[0-9a-f]{12}$/;

/** Which organization an access address belongs to, and whether it is open. */
@Injectable()
export class StudentAccessService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  find(code: string): Promise<Organization | null> {
    return ACCESS_CODE_PATTERN.test(code)
      ? this.organizationsRepository.findByStudentAccessCode(code)
      : Promise.resolve(null);
  }

  /** `null` for an unknown address and for a blocked organization alike. */
  async findOpen(code: string): Promise<Organization | null> {
    const organization = await this.find(code);
    if (
      !organization ||
      (await this.access.isOrganizationBlocked(organization.id))
    ) {
      return null;
    }
    return organization;
  }
}
