import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, isNotNull, isNull, lte } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  DataDeletionKind,
  dataDeletionRequests,
  users,
} from '@config/database/schema';

const open = (organizationId: string) =>
  and(
    eq(dataDeletionRequests.kind, DataDeletionKind.ORGANIZATION),
    eq(dataDeletionRequests.organizationId, organizationId),
    isNull(dataDeletionRequests.canceledAt),
    isNull(dataDeletionRequests.databaseDeletedAt),
  );

@Injectable()
export class DataDeletionRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** When the organization is going to be erased; `null` when it is not. */
  async scheduledFor(organizationId: string): Promise<Date | null> {
    const [request] = await this.db
      .select({ scheduledFor: dataDeletionRequests.scheduledFor })
      .from(dataDeletionRequests)
      .where(open(organizationId));
    return request?.scheduledFor ?? null;
  }

  /** `false` when there is already an open request, which stays as it was. */
  async schedule(organizationId: string, at: Date): Promise<boolean> {
    const created = await this.db
      .insert(dataDeletionRequests)
      .values({
        kind: DataDeletionKind.ORGANIZATION,
        organizationId,
        scheduledFor: at,
      })
      .onConflictDoNothing()
      .returning({ id: dataDeletionRequests.id });
    return created.length > 0;
  }

  /** `false` when there was nothing left to cancel. */
  async cancel(organizationId: string): Promise<boolean> {
    const canceled = await this.db
      .update(dataDeletionRequests)
      .set({ canceledAt: new Date() })
      .where(open(organizationId))
      .returning({ id: dataDeletionRequests.id });
    return canceled.length > 0;
  }

  async dueIds(now: Date): Promise<string[]> {
    const rows = await this.db
      .select({ id: dataDeletionRequests.id })
      .from(dataDeletionRequests)
      .where(
        and(
          isNull(dataDeletionRequests.canceledAt),
          isNull(dataDeletionRequests.databaseDeletedAt),
          lte(dataDeletionRequests.scheduledFor, now),
        ),
      )
      .orderBy(asc(dataDeletionRequests.scheduledFor));
    return rows.map((row) => row.id);
  }

  /** Erased from the database, with files still to remove. */
  pendingFiles() {
    return this.db
      .select({
        id: dataDeletionRequests.id,
        organizationId: dataDeletionRequests.organizationId,
      })
      .from(dataDeletionRequests)
      .where(
        and(
          isNotNull(dataDeletionRequests.databaseDeletedAt),
          isNull(dataDeletionRequests.filesDeletedAt),
        ),
      );
  }

  async filesDeleted(id: string): Promise<void> {
    await this.db
      .update(dataDeletionRequests)
      .set({ filesDeletedAt: new Date() })
      .where(eq(dataDeletionRequests.id, id));
  }

  ownerEmails(organizationId: string) {
    return this.db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.organizationId, organizationId))
      .then((rows) => rows.map((row) => row.email));
  }
}
