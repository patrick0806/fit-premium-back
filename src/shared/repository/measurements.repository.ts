import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  studentAnamneses,
  studentHealthConsents,
  studentMeasurements,
  type Measurement,
  type MeasurementAuthor,
} from '@config/database/schema';

export type MeasurementValues = Pick<
  Measurement,
  | 'day'
  | 'weightKg'
  | 'heightCm'
  | 'waistCm'
  | 'hipCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
>;

/** Years of weekly records. */
const LIMIT = 500;

const m = studentMeasurements;
const c = studentHealthConsents;

/** Every query is restricted to the organization and student received. */
@Injectable()
export class MeasurementsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  private inForce(organizationId: string, studentId: string) {
    return and(
      eq(c.organizationId, organizationId),
      eq(c.studentId, studentId),
      isNull(c.withdrawnAt),
    );
  }

  private one(organizationId: string, studentId: string, id: string) {
    return and(
      eq(m.organizationId, organizationId),
      eq(m.studentId, studentId),
      eq(m.id, id),
    );
  }

  async findConsent(organizationId: string, studentId: string) {
    const [row] = await this.db
      .select({ version: c.version, acceptedAt: c.acceptedAt })
      .from(c)
      .where(this.inForce(organizationId, studentId))
      .orderBy(desc(c.acceptedAt))
      .limit(1);
    return row ?? null;
  }

  /** Accepting again while one is in force changes nothing. */
  async accept(organizationId: string, studentId: string, version: string) {
    await this.db
      .insert(c)
      .values({
        organizationId,
        studentId,
        version,
        acceptedAt: new Date(),
      })
      .onConflictDoNothing();
  }

  /** Every consent, and everything they allowed, goes together. */
  async withdraw(organizationId: string, studentId: string) {
    await this.db.transaction(async (tx) => {
      await tx
        .update(c)
        .set({ withdrawnAt: new Date() })
        .where(this.inForce(organizationId, studentId));
      // A request still waiting has nothing of the student to erase.
      await tx
        .delete(studentAnamneses)
        .where(
          and(
            eq(studentAnamneses.organizationId, organizationId),
            eq(studentAnamneses.studentId, studentId),
            isNotNull(studentAnamneses.answeredAt),
          ),
        );
      await tx
        .delete(m)
        .where(
          and(eq(m.organizationId, organizationId), eq(m.studentId, studentId)),
        );
    });
  }

  /** Newest first. */
  list(organizationId: string, studentId: string) {
    return this.db
      .select()
      .from(m)
      .where(
        and(eq(m.organizationId, organizationId), eq(m.studentId, studentId)),
      )
      .orderBy(desc(m.day), desc(m.createdAt))
      .limit(LIMIT);
  }

  async findById(organizationId: string, studentId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(m)
      .where(this.one(organizationId, studentId, id));
    return row ?? null;
  }

  /**
   * `null` without a consent in force. The consent stays locked until the
   * write ends, so a withdrawal meanwhile cannot leave a record behind.
   */
  insert(
    organizationId: string,
    studentId: string,
    author: MeasurementAuthor,
    values: MeasurementValues,
  ): Promise<Measurement | null> {
    return this.db.transaction(async (tx) => {
      const [consent] = await tx
        .select({ id: c.id })
        .from(c)
        .where(this.inForce(organizationId, studentId))
        .for('share');
      if (!consent) return null;
      const [row] = await tx
        .insert(m)
        .values({ ...values, organizationId, studentId, author })
        .returning();
      return row;
    });
  }

  async update(
    organizationId: string,
    studentId: string,
    id: string,
    values: MeasurementValues,
  ): Promise<Measurement | null> {
    const [row] = await this.db
      .update(m)
      .set({ ...values, updatedAt: new Date() })
      .where(this.one(organizationId, studentId, id))
      .returning();
    return row ?? null;
  }

  async delete(organizationId: string, studentId: string, id: string) {
    await this.db.delete(m).where(this.one(organizationId, studentId, id));
  }
}
