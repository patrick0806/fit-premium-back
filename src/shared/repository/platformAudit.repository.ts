import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  platformAuditEvents,
  users,
  type AuditAction,
} from '@config/database/schema';
import type { Transaction } from './subscriptions.repository';

export type AuditEvent = typeof platformAuditEvents.$inferInsert;

export interface HistoryQuery {
  page: number;
  pageSize: number;
}

/** Only inserts and reads: nothing here changes or removes a record. */
@Injectable()
export class PlatformAuditRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** With `tx`, the record and the change it describes commit together. */
  async record(event: AuditEvent, tx?: Transaction): Promise<void> {
    await (tx ?? this.db).insert(platformAuditEvents).values(event);
  }

  /** Changes of one organization, or of the catalog, newest first. */
  async history(
    action: Extract<AuditAction, 'organization.plan_changed' | 'plans.changed'>,
    organizationId: string | null,
    { page, pageSize }: HistoryQuery,
  ) {
    const where: SQL | undefined = and(
      eq(platformAuditEvents.action, action),
      organizationId
        ? eq(platformAuditEvents.organizationId, organizationId)
        : undefined,
    );
    const [rows, total] = await Promise.all([
      this.db
        .select({
          id: platformAuditEvents.id,
          createdAt: platformAuditEvents.createdAt,
          actorName: users.name,
          before: platformAuditEvents.before,
          after: platformAuditEvents.after,
          reason: platformAuditEvents.reason,
        })
        .from(platformAuditEvents)
        .leftJoin(users, eq(users.id, platformAuditEvents.actorUserId))
        .where(where)
        .orderBy(
          desc(platformAuditEvents.createdAt),
          desc(platformAuditEvents.id),
        )
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.$count(platformAuditEvents, where),
    ]);
    return { rows, total };
  }
}
