import { Injectable } from '@nestjs/common';
import { toSummary } from '@shared/platformAdmin/organizationView';
import {
  AdminOrganizationsRepository,
  PlansRepository,
} from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import type {
  ListOrganizationsDto,
  ListOrganizationsResponseDto,
} from './list.schema';

@Injectable()
export class ListOrganizationsService {
  constructor(
    private readonly organizationsRepository: AdminOrganizationsRepository,
    private readonly plansRepository: PlansRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  async execute(
    query: ListOrganizationsDto,
    now: Date = new Date(),
  ): Promise<ListOrganizationsResponseDto> {
    const [{ rows, total }, catalog] = await Promise.all([
      this.organizationsRepository.list(
        { ...query, search: query.search || undefined },
        now,
      ),
      this.plansRepository.catalog(),
    ]);
    return {
      page: query.page,
      pageSize: query.pageSize,
      totalElements: total,
      totalPages: Math.ceil(total / query.pageSize),
      content: rows.map((row) => toSummary(row, catalog, this.access, now)),
    };
  }
}
