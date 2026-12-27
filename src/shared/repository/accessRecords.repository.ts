import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { accessRecords } from '@config/database/schema';

export type NewAccessRecord = Pick<
  typeof accessRecords.$inferInsert,
  'ip' | 'sourcePort' | 'accountType' | 'accountId'
>;

/** Only inserts and discards. Reading belongs to the operator command. */
@Injectable()
export class AccessRecordsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** The instant is the one of the database. */
  async insert(record: NewAccessRecord): Promise<void> {
    await this.db.insert(accessRecords).values(record);
  }

  /** The term is of the law: six whole months, never less. */
  async deleteExpired(): Promise<void> {
    await this.db
      .delete(accessRecords)
      .where(lt(accessRecords.occurredAt, sql`now() - interval '6 months'`));
  }
}
