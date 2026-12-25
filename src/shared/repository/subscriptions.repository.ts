import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, getColumns } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  StudentStatus,
  students,
  subscriptions,
  type Plan,
  type Subscription,
} from '@config/database/schema';

export type Transaction = Parameters<
  Parameters<NodePgDatabase['transaction']>[0]
>[0];

export interface LockedSubscription {
  tx: Transaction;
  subscription: Subscription;
  activeStudents: number;
}

const activeStudentsOf = (organizationId: string) =>
  and(
    eq(students.organizationId, organizationId),
    eq(students.status, StudentStatus.ACTIVE),
  );

@Injectable()
export class SubscriptionsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async findByOrganizationId(
    organizationId: string,
  ): Promise<Subscription | null> {
    const [subscription] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId));
    return subscription ?? null;
  }

  /**
   * For reading. One statement, so plan and count belong to the same instant
   * even while either of them is changing.
   */
  async findWithActiveStudents(
    organizationId: string,
  ): Promise<{ subscription: Subscription; activeStudents: number } | null> {
    const [row] = await this.db
      .select({
        subscription: getColumns(subscriptions),
        activeStudents: this.db.$count(
          students,
          activeStudentsOf(organizationId),
        ),
      })
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId));
    return row ?? null;
  }

  /**
   * Serializes everything that takes a seat or changes the plan of one
   * organization: the subscription row is locked until `work` ends, and the
   * count is read after the lock, so it sees what the previous holder wrote.
   * `null` subscription means the organization does not exist.
   */
  withSubscriptionLock<T>(
    organizationId: string,
    work: (locked: LockedSubscription | null) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      const [subscription] = await tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.organizationId, organizationId))
        .for('update');
      if (!subscription) {
        return work(null);
      }
      const activeStudents = await tx.$count(
        students,
        activeStudentsOf(organizationId),
      );
      return work({ tx, subscription, activeStudents });
    });
  }

  async updatePlan(
    tx: Transaction,
    organizationId: string,
    plan: Plan,
  ): Promise<void> {
    await tx
      .update(subscriptions)
      .set({ plan, updatedAt: new Date() })
      .where(eq(subscriptions.organizationId, organizationId));
  }
}
