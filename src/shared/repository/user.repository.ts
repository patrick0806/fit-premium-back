import { Injectable } from '@nestjs/common';
import {
  authEmailTokens,
  UserRole,
  users,
  type NewUser,
  type User,
} from '@config/database/schema';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  isUniqueViolation,
  violatedConstraint,
} from '@shared/utils/isUniqueViolation.util';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, count, eq, like, SQL } from 'drizzle-orm';
import type {
  PaginatedResponse,
  PaginationDTO,
} from '@shared/dtos/pagination.dto';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectDrizzle()
    private db: NodePgDatabase,
  ) { }

  async create(newUser: NewUser): Promise<User> {
    const [saved] = await this.db.insert(users).values(newUser).returning();
    return saved;
  }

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
   * email is unverified and ends the links sent for the previous one.
   */
  async updateContact(
    id: string,
    contact: { email: string; phoneNumber: string | null },
    emailChanged: boolean,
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

  /** For password sign-in only. */
  async findCredentials(
    email: string,
  ): Promise<{ user: User; passwordHash: string | null } | null> {
    const user = await this.findByEmail(email);
    return user ? { user, passwordHash: user.password } : null;
  }

  async update(id: string, data: Partial<User>): Promise<User> {
    const [row] = await this.db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    return row;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db
      .update(users)
      .set({ password: passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id));
  }

  async delete(id: string): Promise<User | null> {
    const [user] = await this.db
      .delete(users)
      .where(eq(users.id, id))
      .returning();
    return user ?? null;
  }

  async countActiveAdmins(): Promise<number> {
    return this.db.$count(
      users,
      and(eq(users.role, UserRole.ADMIN), eq(users.isActive, true)),
    );
  }

  async updateEmail(id: string, email: string): Promise<User | null> {
    const [user] = await this.db
      .update(users)
      .set({ email, emailVerified: false, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async list(
    pagination: PaginationDTO,
    filters: { isActive: boolean; name: string; role: UserRole },
  ): Promise<PaginatedResponse<Partial<User>>> {
    const conditions: SQL[] = [];
    if (filters.isActive != null) {
      conditions.push(eq(users.isActive, filters.isActive));
    }

    if (filters.role != null) {
      conditions.push(eq(users.role, filters.role));
    }

    if (filters.name) {
      conditions.push(like(users.name, `%${filters.name}%`));
    }

    const where = conditions.length ? and(...conditions) : undefined;
    const { page, pageSize } = pagination;
    const skip = (page - 1) * pageSize;
    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          isActive: users.isActive,
        })
        .from(users)
        .where(where)
        .limit(pageSize)
        .offset(skip),
      this.db.select({ value: count() }).from(users).where(where),
    ]);

    const totalElements = Number(totalRows[0]?.value ?? 0);
    const totalPages = Math.max(0, Math.ceil(totalElements / pageSize));
    return {
      page,
      pageSize,
      totalElements,
      totalPages,
      content: rows,
    };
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
