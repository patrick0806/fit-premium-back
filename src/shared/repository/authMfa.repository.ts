import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AuthenticationStorage } from '@nestjs/authentication';
import type { MfaStore, TotpRecord } from '@nestjs/authentication';
import { and, eq, gt, isNull, lt, lte, or, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  authMfaFailures,
  authMfaRecoveryCodes,
  authMfaTotp,
} from '@config/database/schema';

/**
 * Second-factor store of `@nestjs/authentication`, on PostgreSQL. What stops a
 * code from being accepted twice is a single conditional write, never a read
 * followed by a write.
 */
@Injectable()
export class AuthMfaRepository implements MfaStore {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ mfa: this });
  }

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(authMfaTotp)
      .where(eq(authMfaTotp.userId, userId));
    if (!row) {
      return undefined;
    }
    return {
      secret: row.secret,
      confirmed: row.confirmed,
      ...(row.pendingSecret !== null && { pendingSecret: row.pendingSecret }),
      ...(row.lastUsedStep !== null && { lastUsedStep: row.lastUsedStep }),
    };
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (!record) {
      await this.db.delete(authMfaTotp).where(eq(authMfaTotp.userId, userId));
      return;
    }
    const values = {
      secret: record.secret,
      confirmed: record.confirmed,
      pendingSecret: record.pendingSecret ?? null,
      lastUsedStep: record.lastUsedStep ?? null,
    };
    await this.db
      .insert(authMfaTotp)
      .values({ userId, ...values })
      .onConflictDoUpdate({
        target: authMfaTotp.userId,
        set: {
          ...values,
          // Never lowered, so a record read before a claim reopens nothing.
          lastUsedStep: sql`greatest(${authMfaTotp.lastUsedStep}, excluded.last_used_step)`,
        },
      });
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    const rows = await this.db
      .update(authMfaTotp)
      .set({ lastUsedStep: step })
      .where(
        and(
          eq(authMfaTotp.userId, userId),
          or(isNull(authMfaTotp.lastUsedStep), lt(authMfaTotp.lastUsedStep, step)),
        ),
      )
      .returning({ userId: authMfaTotp.userId });
    return rows.length === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(authMfaRecoveryCodes)
        .where(eq(authMfaRecoveryCodes.userId, userId));
      if (hashes.length) {
        await tx
          .insert(authMfaRecoveryCodes)
          .values(hashes.map((hash) => ({ userId, hash })));
      }
    });
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    const rows = await this.db
      .delete(authMfaRecoveryCodes)
      .where(
        and(
          eq(authMfaRecoveryCodes.userId, userId),
          eq(authMfaRecoveryCodes.hash, hash),
        ),
      )
      .returning({ hash: authMfaRecoveryCodes.hash });
    return rows.length === 1;
  }

  countRecoveryCodes(userId: string): Promise<number> {
    return this.db.$count(
      authMfaRecoveryCodes,
      eq(authMfaRecoveryCodes.userId, userId),
    );
  }

  /**
   * Two statements, each committed on its own: of calls in parallel, the n-th
   * to insert counts at least n.
   */
  async recordMfaFailure(
    userId: string,
    windowMs: number,
    now: number,
  ): Promise<number> {
    await this.db
      .delete(authMfaFailures)
      .where(
        and(
          eq(authMfaFailures.userId, userId),
          lte(authMfaFailures.at, now - windowMs),
        ),
      );
    await this.db.insert(authMfaFailures).values({ userId, at: now });
    return this.countMfaFailures(userId, windowMs, now);
  }

  countMfaFailures(
    userId: string,
    windowMs: number,
    now: number,
  ): Promise<number> {
    return this.db.$count(
      authMfaFailures,
      and(
        eq(authMfaFailures.userId, userId),
        gt(authMfaFailures.at, now - windowMs),
      ),
    );
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.db
      .delete(authMfaFailures)
      .where(eq(authMfaFailures.userId, userId));
  }
}
