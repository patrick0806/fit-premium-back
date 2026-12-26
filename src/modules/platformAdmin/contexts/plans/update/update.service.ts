import { Injectable } from '@nestjs/common';
import { CATALOG_PLANS } from '@config/database/schema';
import { planLimitBelowUsage } from '@shared/platformAdmin/errors';
import {
  AdminPlansRepository,
  PlatformAuditRepository,
} from '@shared/repository';
import type { CatalogDto } from '../plans.schema';

@Injectable()
export class UpdateCatalogService {
  constructor(
    private readonly plansRepository: AdminPlansRepository,
    private readonly audit: PlatformAuditRepository,
  ) {}

  /**
   * A limit only shrinks when every organization of the plan fits in it.
   * Nobody is suspended, and a price charges nothing.
   */
  execute(next: CatalogDto, actorUserId: string): Promise<CatalogDto> {
    return this.plansRepository.withCatalogLock(
      async ({ tx, catalog, organizationsAbove, save }) => {
        const changed = CATALOG_PLANS.filter(
          (plan) =>
            next[plan].studentLimit !== catalog[plan].studentLimit ||
            next[plan].priceCents !== catalog[plan].priceCents,
        );
        if (!changed.length) {
          return next;
        }
        const above: string[] = [];
        for (const plan of changed) {
          if (next[plan].studentLimit < catalog[plan].studentLimit) {
            above.push(
              ...(await organizationsAbove(plan, next[plan].studentLimit)),
            );
          }
        }
        if (above.length) {
          throw planLimitBelowUsage(above.length);
        }
        for (const plan of changed) {
          await save(plan, next[plan]);
        }
        await this.audit.record(
          {
            actorUserId,
            actorOrigin: 'admin',
            action: 'plans.changed',
            before: { BASIC: catalog.BASIC, STANDARD: catalog.STANDARD },
            after: { BASIC: next.BASIC, STANDARD: next.STANDARD },
          },
          tx,
        );
        return next;
      },
    );
  }
}
