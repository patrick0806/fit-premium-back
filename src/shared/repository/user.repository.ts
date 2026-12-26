import { Injectable } from '@nestjs/common';
import {
  authEmailTokens,
  UserRole,
  users,
  type User,
} from '@config/database/schema';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  isUniqueViolation,
  violatedConstraint,
} from '@shared/utils/isUniqueViolation.util';
import { revokeSessionsOf } from './revokeSessions';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq } from 'drizzle-orm';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectDrizzle()
    private db: NodePgDatabase,
  ) { }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email));
    return user;
  }

  async findByPhone(phoneNumber: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.phoneNumber, phoneNumber));
    return user;
  }

  /**
   * Email and phone in one statement, so a conflict changes neither. A new
   * email is unverified and ends the links sent for the previous one. With
   * `endSessions`, the sessions end in the same transaction.
   */
  async updateContact(
    id: string,
    contact: { email: string; phoneNumber: string | null },
    { emailChanged = false, endSessions = false },
  ): Promise<User | 'email' | 'phone' | null> {
    try {
      return await this.db.transaction(async (tx) => {
        const [user] = await tx
          .update(users)
          .set({
            email: contact.email,
            phoneNumber: contact.phoneNumber,
            ...(emailChanged && { emailVerified: false }),
            updatedAt: new Date(),
          })
          .where(eq(users.id, id))
          .returning();
        if (user && emailChanged) {
          await tx.delete(authEmailTokens).where(eq(authEmailTokens.userId, id));
        }
        if (user && endSessions) {
          await revokeSessionsOf(tx, id);
        }
        return user ?? null;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      return violatedConstraint(error) === 'users_phone_number_idx'
        ? 'phone'
        : 'email';
    }
  }

  /**
   * The new password, the reset links ended and every session with them, all or
   * nothing. A pending email verification stays.
   */
  changePassword(id: string, passwordHash: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ password: passwordHash, updatedAt: new Date() })
        .where(eq(users.id, id));
      await tx
        .delete(authEmailTokens)
        .where(
          and(
            eq(authEmailTokens.userId, id),
            eq(authEmailTokens.purpose, 'password-reset'),
          ),
        );
      await revokeSessionsOf(tx, id);
    });
  }

  /** For password sign-in only. */
  async findCredentials(
    email: string,
  ): Promise<{ user: User; passwordHash: string | null } | null> {
    const user = await this.findByEmail(email);
    return user ? { user, passwordHash: user.password } : null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db
      .update(users)
      .set({ password: passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id));
  }

  /** The administrator's own password; the setup window closes. */
  async completeAdminSetup(id: string, passwordHash: string): Promise<void> {
    await this.db
      .update(users)
      .set({
        password: passwordHash,
        mfaEnrollmentExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, id), eq(users.role, UserRole.ADMIN)));
  }

  /**
   * Marks the address verified only while it is still the user's, in one
   * conditional update. `false` when the address changed or the user is gone.
   */
  async markEmailVerified(id: string, email: string): Promise<boolean> {
    const rows = await this.db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(and(eq(users.id, id), eq(users.email, normalize(email))))
      .returning({ id: users.id });
    return rows.length === 1;
  }
}

// As the package passes addresses to handlers: an accent typed as two code points matches the stored one.
const normalize = (email: string) =>
  email.trim().normalize('NFC').toLowerCase();
