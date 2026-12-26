import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { organizations } from './organization';

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export const userRoleEnum = pgEnum('user_role', [
  UserRole.USER,
  UserRole.ADMIN,
]);

export const users = pgTable(
  'users',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    /** Tenant of the account. Only platform admins have none. */
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'cascade',
    }),
    name: varchar('name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    phoneNumber: varchar('phone_number', { length: 20 }),
    /** Professional registration without mask, such as `094821GSP`. */
    cref: varchar('cref', { length: 9 }),
    password: varchar('password', { length: 255 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    role: userRoleEnum('role').notNull().default(UserRole.USER),
    /** Until when an administrator may set up the second factor. */
    mfaEnrollmentExpiresAt: timestamp('mfa_enrollment_expires_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('email_idx').on(t.email),
    index('role_idx').on(t.role),
    /** Signs in by phone too. Accounts without one (`NULL`) do not collide. */
    uniqueIndex('users_phone_number_idx').on(t.phoneNumber),
    /** One account per organization in the MVP. Admins have none (`NULL`). */
    uniqueIndex('users_organization_idx').on(t.organizationId),
    check(
      'users_organization_required',
      sql`${t.role} = 'ADMIN' OR ${t.organizationId} IS NOT NULL`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
