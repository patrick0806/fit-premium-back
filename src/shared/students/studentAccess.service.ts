import { Injectable } from '@nestjs/common';
import type { Organization } from '@config/database/schema';
import { isValidSlug } from '@shared/brand/slug';
import { OrganizationsRepository } from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

/** Which organization an access address belongs to, and whether it is open. */
@Injectable()
export class StudentAccessService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  find(slug: string): Promise<Organization | null> {
    return isValidSlug(slug)
      ? this.organizationsRepository.findBySlug(slug)
      : Promise.resolve(null);
  }

  /** `null` for an unknown address and for a blocked organization alike. */
  async findOpen(slug: string): Promise<Organization | null> {
    const organization = await this.find(slug);
    if (
      !organization ||
      (await this.access.isOrganizationBlocked(organization.id))
    ) {
      return null;
    }
    return organization;
  }
}
