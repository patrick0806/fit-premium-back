import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AuthenticationStorage } from '@nestjs/authentication';
import type {
  RefreshTokenRecord,
  RefreshTokenStore,
} from '@nestjs/authentication';
import { and, eq, isNull, lte } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  authRefreshTokenFamilies,
  authRefreshTokens,
} from '@config/database/schema';

type TokenRow = typeof authRefreshTokens.$inferSelect;

/** Refresh-token store of `@nestjs/authentication`, on PostgreSQL. */
@Injectable()
export class AuthRefreshTokensRepository implements RefreshTokenStore {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db
      .select({
        token: authRefreshTokens,
        familyExpiresAt: authRefreshTokenFamilies.familyExpiresAt,
      })
      .from(authRefreshTokens)
      .innerJoin(
        authRefreshTokenFamilies,
        eq(authRefreshTokens.familyId, authRefreshTokenFamilies.id),
      )
      .where(eq(authRefreshTokens.id, id));
    return row ? toRecord(row.token, row.familyExpiresAt) : undefined;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      // onConflictDoNothing keeps a revoked family revoked for later tokens.
      await tx
        .insert(authRefreshTokenFamilies)
        .values({
          id: record.familyId,
          userId: record.userId,
          familyExpiresAt: record.familyExpiresAt,
        })
        .onConflictDoNothing();
      await tx.insert(authRefreshTokens).values({
        id: record.id,
        familyId: record.familyId,
        userId: record.userId,
        expiresAt: record.expiresAt,
        createdAt: record.createdAt,
        usedAt: record.usedAt ?? null,
        claims: record.claims ?? null,
      });
      // Families past their absolute lifetime are dropped with their tokens.
      await tx
        .delete(authRefreshTokenFamilies)
        .where(lte(authRefreshTokenFamilies.familyExpiresAt, record.createdAt));
    });
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const rows = await this.db
      .update(authRefreshTokens)
      .set({ usedAt: at })
      .where(and(eq(authRefreshTokens.id, id), isNull(authRefreshTokens.usedAt)))
      .returning({ id: authRefreshTokens.id });
    return rows.length === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.db
      .update(authRefreshTokenFamilies)
      .set({ revoked: true })
      .where(eq(authRefreshTokenFamilies.id, familyId));
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const [family] = await this.db
      .select({ revoked: authRefreshTokenFamilies.revoked })
      .from(authRefreshTokenFamilies)
      .where(eq(authRefreshTokenFamilies.id, familyId));
    return family?.revoked ?? false;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.db
      .update(authRefreshTokenFamilies)
      .set({ revoked: true })
      .where(eq(authRefreshTokenFamilies.userId, userId));
  }
}

function toRecord(row: TokenRow, familyExpiresAt: Date): RefreshTokenRecord {
  return {
    id: row.id,
    familyId: row.familyId,
    userId: row.userId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    familyExpiresAt,
    ...(row.usedAt && { usedAt: row.usedAt }),
    ...(row.claims && { claims: row.claims as Record<string, unknown> }),
  };
}
