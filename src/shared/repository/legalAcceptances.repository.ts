import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { legalAcceptances } from '@config/database/schema';
import type { LegalVersion } from '@shared/legal/documents';
import type { Transaction } from './trainingPlanRows';

/** An owner or a student: always the one of the session. */
export type LegalPerson = { userId: string } | { studentId: string };

/**
 * Accepting a version again changes nothing: the unique index of the person,
 * document and version keeps the first instant.
 */
export const insertAcceptances = async (
  executor: NodePgDatabase | Transaction,
  person: LegalPerson,
  documents: LegalVersion[],
  acceptedAt: Date,
): Promise<void> => {
  await executor
    .insert(legalAcceptances)
    .values(documents.map((item) => ({ ...item, ...person, acceptedAt })))
    .onConflictDoNothing();
};

@Injectable()
export class LegalAcceptancesRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findByPerson(person: LegalPerson): Promise<LegalVersion[]> {
    return this.db
      .select({
        document: legalAcceptances.document,
        version: legalAcceptances.version,
      })
      .from(legalAcceptances)
      .where(
        'userId' in person
          ? eq(legalAcceptances.userId, person.userId)
          : eq(legalAcceptances.studentId, person.studentId),
      ) as Promise<LegalVersion[]>;
  }

  insert(person: LegalPerson, documents: LegalVersion[], acceptedAt: Date) {
    return insertAcceptances(this.db, person, documents, acceptedAt);
  }
}
