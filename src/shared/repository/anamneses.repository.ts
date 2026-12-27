import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  HealthConsentScope,
  MeasurementAuthor,
  studentAnamneses,
  studentHealthConsents,
  studentMeasurements,
} from '@config/database/schema';

export interface AnamnesisAnswer {
  answers: Record<string, unknown>;
  consentVersion: string;
  /** `null` when neither weight nor height was informed. */
  measure: {
    day: string;
    weightKg: number | null;
    heightCm: number | null;
  } | null;
}

const a = studentAnamneses;

/** Every query is restricted to the organization and student received. */
@Injectable()
export class AnamnesesRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  private of(organizationId: string, studentId: string) {
    return and(
      eq(a.organizationId, organizationId),
      eq(a.studentId, studentId),
    );
  }

  /** Newest request first. */
  list(organizationId: string, studentId: string) {
    return this.db
      .select()
      .from(a)
      .where(this.of(organizationId, studentId))
      .orderBy(desc(a.requestedAt));
  }

  /** Asking again while one waits only moves its instant. */
  async request(
    organizationId: string,
    studentId: string,
    version: string,
    requestedAt: Date,
  ) {
    await this.db
      .insert(a)
      .values({ organizationId, studentId, version, requestedAt })
      .onConflictDoUpdate({
        target: a.studentId,
        targetWhere: sql`${a.answeredAt} IS NULL`,
        set: { version, requestedAt },
      });
  }

  /**
   * The answers, the consent and the measures are saved together. `false` when
   * nothing was waiting.
   */
  answer(
    organizationId: string,
    studentId: string,
    { answers, consentVersion, measure }: AnamnesisAnswer,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const [answered] = await tx
        .update(a)
        .set({ answers, answeredAt: now })
        .where(and(this.of(organizationId, studentId), isNull(a.answeredAt)))
        .returning({ id: a.id });
      if (!answered) return false;
      await tx
        .insert(studentHealthConsents)
        .values({
          organizationId,
          studentId,
          scope: HealthConsentScope.ANAMNESIS,
          version: consentVersion,
          acceptedAt: now,
        })
        .onConflictDoNothing();
      if (measure) {
        await tx.insert(studentMeasurements).values({
          ...measure,
          organizationId,
          studentId,
          author: MeasurementAuthor.STUDENT,
          // The instant of the answer, so it is told as one thing only.
          createdAt: now,
        });
      }
      return true;
    });
  }
}
