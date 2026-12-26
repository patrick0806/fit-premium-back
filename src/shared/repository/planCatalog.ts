import { asc } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { plans, type CatalogPlan } from '@config/database/schema';
import type { PlanCatalog } from '@shared/subscriptions/seats';

export const toCatalog = (rows: (typeof plans.$inferSelect)[]): PlanCatalog =>
  Object.fromEntries(
    rows.map(({ code, studentLimit, priceCents }) => [
      code as CatalogPlan,
      { studentLimit, priceCents },
    ]),
  ) as PlanCatalog;

/**
 * Both plans, always in the same order. With `share`, a change of the catalog
 * waits until the transaction ends, and one in progress is waited for.
 */
export async function readCatalog(
  db: Pick<NodePgDatabase, 'select'>,
  { share = false } = {},
): Promise<PlanCatalog> {
  const query = db.select().from(plans).orderBy(asc(plans.code));
  return toCatalog(await (share ? query.for('share') : query));
}
