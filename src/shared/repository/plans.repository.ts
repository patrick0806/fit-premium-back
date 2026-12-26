import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PlanCatalog } from '@shared/subscriptions/seats';
import { readCatalog } from './planCatalog';

/** The catalog belongs to the platform, to no organization. */
@Injectable()
export class PlansRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  catalog(): Promise<PlanCatalog> {
    return readCatalog(this.db);
  }
}
