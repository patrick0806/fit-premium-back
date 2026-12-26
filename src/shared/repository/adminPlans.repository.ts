import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  plans,
  StudentStatus,
  students,
  subscriptions,
  type CatalogPlan,
} from '@config/database/schema';
import type { PlanCatalog } from '@shared/subscriptions/seats';
import { toCatalog } from './planCatalog';
import type { Transaction } from './subscriptions.repository';

export interface LockedCatalog {
  tx: Transaction;
  catalog: PlanCatalog;
  /** Organizations of `plan` with more active students than `limit`. */
  organizationsAbove: (plan: CatalogPlan, limit: number) => Promise<string[]>;
  save: (
    plan: CatalogPlan,
    values: PlanCatalog[CatalogPlan],
  ) => Promise<void>;
}

/** Changes of the catalog, which every organization of a plan feels. */
@Injectable()
export class AdminPlansRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /**
   * Both rows locked, always in the same order. Whoever is taking a seat holds
   * a share of them, so the counts see what they wrote.
   */
  withCatalogLock<T>(work: (locked: LockedCatalog) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(plans)
        .orderBy(asc(plans.code))
        .for('update');
      return work({
        tx,
        catalog: toCatalog(rows),
        organizationsAbove: async (plan, limit) => {
          const above = await tx
            .select({ id: subscriptions.organizationId })
            .from(subscriptions)
            .innerJoin(
              students,
              and(
                eq(students.organizationId, subscriptions.organizationId),
                eq(students.status, StudentStatus.ACTIVE),
              ),
            )
            .where(eq(subscriptions.plan, plan))
            .groupBy(subscriptions.organizationId)
            .having(gt(sql`count(*)`, limit));
          return above.map((row) => row.id);
        },
        save: async (plan, values) => {
          await tx
            .update(plans)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(plans.code, plan));
        },
      });
    });
  }
}
