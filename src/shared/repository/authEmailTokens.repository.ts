import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AuthenticationStorage } from '@nestjs/authentication';
import type {
  EmailTokenPurpose,
  EmailTokenRecord,
  EmailTokenStore,
} from '@nestjs/authentication';
import { and, asc, count, eq, lte, inArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { authEmailTokens } from '@config/database/schema';

export const MAX_PENDING_EMAIL_TOKENS = 10_000;

/** Email token store (verification and password reset links), on PostgreSQL. */
@Injectable()
export class AuthEmailTokensRepository implements EmailTokenStore {
  /** Pending tokens kept at most; the contract suite lowers it to test eviction. */
  cap = MAX_PENDING_EMAIL_TOKENS;

  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(authEmailTokens).values({
        id: record.id,
        purpose: record.purpose,
        userId: record.userId,
        email: record.email,
        fingerprint: record.fingerprint ?? null,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
      });
      await tx
        .delete(authEmailTokens)
        .where(lte(authEmailTokens.expiresAt, record.createdAt));

      const [{ total }] = await tx
        .select({ total: count() })
        .from(authEmailTokens);
      const excess = Number(total) - this.cap;
      if (excess > 0) {
        const oldest = await tx
          .select({ id: authEmailTokens.id })
          .from(authEmailTokens)
          .orderBy(asc(authEmailTokens.expiresAt))
          .limit(excess);
        await tx.delete(authEmailTokens).where(
          inArray(authEmailTokens.id, oldest.map((row) => row.id)),
        );
      }
    });
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const [row] = await this.db
      .delete(authEmailTokens)
      .where(and(eq(authEmailTokens.id, id), eq(authEmailTokens.purpose, purpose)))
      .returning();
    if (!row) {
      return undefined;
    }
    return {
      id: row.id,
      purpose: row.purpose as EmailTokenPurpose,
      userId: row.userId,
      email: row.email,
      ...(row.fingerprint && { fingerprint: row.fingerprint }),
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    };
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.db
      .delete(authEmailTokens)
      .where(and(eq(authEmailTokens.userId, userId), eq(authEmailTokens.purpose, purpose)));
  }
}
