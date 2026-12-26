import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  authMfaFailures,
  authMfaRecoveryCodes,
  authMfaTotp,
  authRefreshTokenFamilies,
  platformAuditEvents,
  UserRole,
  users,
  type AuditAction,
} from '@config/database/schema';

export interface Account {
  id: string;
  role: UserRole;
}

export interface NewAdmin {
  name: string;
  email: string;
  passwordHash: string;
  enrollmentExpiresAt: Date;
}

/**
 * What the operator commands write. Each command is one transaction with its
 * record in the history, so neither happens without the other.
 */
export class AdminOperatorRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async findByEmail(email: string): Promise<Account | null> {
    const [user] = await this.db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.email, email));
    return user ?? null;
  }

  create({ passwordHash, enrollmentExpiresAt, ...data }: NewAdmin): Promise<void> {
    return this.db.transaction(async (tx) => {
      const [admin] = await tx
        .insert(users)
        .values({
          ...data,
          password: passwordHash,
          role: UserRole.ADMIN,
          emailVerified: true,
          mfaEnrollmentExpiresAt: enrollmentExpiresAt,
        })
        .returning({ id: users.id });
      await record(tx, 'admin.created', admin.id);
    });
  }

  disable(id: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(users.id, id));
      // The tokens go with their families.
      await tx
        .delete(authRefreshTokenFamilies)
        .where(eq(authRefreshTokenFamilies.userId, id));
      await record(tx, 'admin.disabled', id);
    });
  }

  /** Active again, with a new password and no authenticator. */
  reset(
    id: string,
    passwordHash: string,
    enrollmentExpiresAt: Date,
  ): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          password: passwordHash,
          isActive: true,
          mfaEnrollmentExpiresAt: enrollmentExpiresAt,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id));
      for (const table of [authMfaTotp, authMfaRecoveryCodes, authMfaFailures]) {
        await tx.delete(table).where(eq(table.userId, id));
      }
      await tx
        .delete(authRefreshTokenFamilies)
        .where(eq(authRefreshTokenFamilies.userId, id));
      await record(tx, 'admin.reset', id);
    });
  }
}

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

async function record(
  tx: Transaction,
  action: AuditAction,
  targetUserId: string,
): Promise<void> {
  await tx
    .insert(platformAuditEvents)
    .values({ actorOrigin: 'operator', action, targetUserId });
}
