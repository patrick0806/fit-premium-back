import { Injectable } from '@nestjs/common';
import { PlatformAuditRepository } from '@shared/repository';
import type { HistoryDto } from './history.schema';

@Injectable()
export class HistoryService {
  constructor(private readonly audit: PlatformAuditRepository) {}

  ofOrganization(organizationId: string, query: HistoryDto) {
    return this.page('organization.plan_changed', organizationId, query);
  }

  ofCatalog(query: HistoryDto) {
    return this.page('plans.changed', null, query);
  }

  private async page(
    action: 'organization.plan_changed' | 'plans.changed',
    organizationId: string | null,
    { page, pageSize }: HistoryDto,
  ) {
    const { rows, total } = await this.audit.history(action, organizationId, {
      page,
      pageSize,
    });
    return {
      page,
      pageSize,
      totalElements: total,
      totalPages: Math.ceil(total / pageSize),
      content: rows,
    };
  }
}
