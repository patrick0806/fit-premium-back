import { Injectable } from '@nestjs/common';
import { organizationNotFound } from '@shared/platformAdmin/errors';
import { toSummary } from '@shared/platformAdmin/organizationView';
import {
  AdminOrganizationsRepository,
  PlansRepository,
  PlatformAuditRepository,
} from '@shared/repository';
import { priceCentsOf } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import type { OrganizationDetailDto } from './detail.schema';

@Injectable()
export class OrganizationDetailService {
  constructor(
    private readonly organizationsRepository: AdminOrganizationsRepository,
    private readonly plansRepository: PlansRepository,
    private readonly access: SubscriptionAccessService,
    private readonly audit: PlatformAuditRepository,
  ) {}

  /** The opening is recorded before anything is answered. */
  async execute(
    organizationId: string,
    actorUserId: string,
    now: Date = new Date(),
  ): Promise<OrganizationDetailDto> {
    const row = await this.organizationsRepository.findById(organizationId);
    if (!row) {
      throw organizationNotFound();
    }
    const [catalog, students] = await Promise.all([
      this.plansRepository.catalog(),
      this.organizationsRepository.studentCounts(organizationId),
    ]);
    await this.audit.record({
      actorUserId,
      actorOrigin: 'admin',
      action: 'organization.viewed',
      organizationId,
    });
    const { ownerName, emailVerified, ...summary } = toSummary(
      row,
      catalog,
      this.access,
      now,
    );
    return {
      ...summary,
      cnpj: row.cnpj,
      owner: {
        name: ownerName,
        email: row.ownerEmail,
        phoneNumber: row.ownerPhoneNumber,
        emailVerified,
      },
      trialEndsAt: row.subscription.trialEndsAt.toISOString(),
      priceCents: priceCentsOf(row.subscription, catalog),
      students: {
        active: students.ACTIVE,
        pending: students.PENDING,
        suspended: students.SUSPENDED,
      },
    };
  }
}
