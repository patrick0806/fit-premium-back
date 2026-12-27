import { and, asc, eq, gte, lt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { accessRecords, platformAuditEvents } from '@config/database/schema';

export interface AccessRecordsRequest {
  filter: 'account' | 'ip';
  target: string;
  from: Date;
  /** Not included. */
  to: Date;
  /** Who reads, and the lawsuit or request that justifies it. */
  responsible: string;
  reason: string;
}

/**
 * The only way to read the access records. The reading and its audit commit
 * together, so none is delivered without the other.
 */
export class AccessRecordsExportRepository {
  constructor(private readonly db: NodePgDatabase) {}

  read(request: AccessRecordsRequest) {
    const { filter, target, from, to, responsible, reason } = request;
    const startedAt = new Date();
    return this.db.transaction(async (tx) => {
      const records = await tx
        .select({
          occurredAt: accessRecords.occurredAt,
          ip: accessRecords.ip,
          sourcePort: accessRecords.sourcePort,
          accountType: accessRecords.accountType,
          accountId: accessRecords.accountId,
        })
        .from(accessRecords)
        .where(
          and(
            filter === 'ip'
              ? eq(accessRecords.ip, target)
              : eq(accessRecords.accountId, target),
            gte(accessRecords.occurredAt, from),
            lt(accessRecords.occurredAt, to),
          ),
        )
        .orderBy(asc(accessRecords.occurredAt), asc(accessRecords.id));
      // Without the target: the audit has no term to be discarded.
      await tx.insert(platformAuditEvents).values({
        actorOrigin: 'operator',
        action: 'access_records.read',
        reason,
        after: {
          responsible,
          filter,
          from: from.toISOString(),
          to: to.toISOString(),
          records: records.length,
          startedAt: startedAt.toISOString(),
          finishedAt: new Date().toISOString(),
        },
      });
      return records;
    });
  }
}
