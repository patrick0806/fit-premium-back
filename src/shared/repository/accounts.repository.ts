import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { like } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  legalAcceptances,
  organizations,
  subscriptions,
  users,
  type LegalDocument,
  type Organization,
  type Subscription,
  type User,
} from '@config/database/schema';
import {
  firstFreeSlug,
  slugBase,
  withSlugSuffix,
} from '@shared/brand/slug';
import {
  isUniqueViolation,
  violatedConstraint,
} from '@shared/utils/isUniqueViolation.util';

export interface NewAccount {
  name: string;
  email: string;
  /** Already hashed. */
  password: string;
  phoneNumber?: string;
  cref?: string;
  organizationName: string;
  cnpj?: string;
  legal: { document: LegalDocument; version: string }[];
  acceptedAt: Date;
  trialEndsAt: Date;
}

export interface Account {
  user: User;
  organization: Organization;
  subscription: Subscription;
}

type Tx = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

const ORDERED_ATTEMPTS = 5;

/**
 * With an address no other organization has. A conflict does not abort the
 * transaction: another one is tried, and at last a random suffix.
 */
async function insertOrganization(
  tx: Tx,
  data: NewAccount,
): Promise<Organization> {
  const base = slugBase(data.organizationName);
  for (let attempt = 0; attempt <= ORDERED_ATTEMPTS; attempt++) {
    let slug: string;
    if (attempt < ORDERED_ATTEMPTS) {
      // The first 40 characters are kept by every suffixed candidate.
      const rows = await tx
        .select({ slug: organizations.slug })
        .from(organizations)
        .where(like(organizations.slug, `${base.slice(0, 40)}%`));
      slug = firstFreeSlug(base, new Set(rows.map((row) => row.slug)));
    } else {
      slug = withSlugSuffix(base, randomBytes(3).toString('hex'));
    }
    const [organization] = await tx
      .insert(organizations)
      .values({ name: data.organizationName, cnpj: data.cnpj, slug })
      .onConflictDoNothing({ target: organizations.slug })
      .returning();
    if (organization) return organization;
  }
  throw new Error('No address available for the organization');
}

@Injectable()
export class AccountsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /**
   * Creates the organization, its owner, the trial and the legal records in one
   * transaction. `'email'` or `'phone'` when another account has that value:
   * the only unique ones the caller provides.
   */
  async create(data: NewAccount): Promise<Account | 'email' | 'phone'> {
    try {
      return await this.db.transaction(async (tx) => {
        const organization = await insertOrganization(tx, data);
        const [user] = await tx
          .insert(users)
          .values({
            organizationId: organization.id,
            name: data.name,
            email: data.email,
            password: data.password,
            phoneNumber: data.phoneNumber,
            cref: data.cref,
          })
          .returning();
        const [subscription] = await tx
          .insert(subscriptions)
          .values({
            organizationId: organization.id,
            trialEndsAt: data.trialEndsAt,
          })
          .returning();
        await tx.insert(legalAcceptances).values(
          data.legal.map((item) => ({
            ...item,
            userId: user.id,
            acceptedAt: data.acceptedAt,
          })),
        );
        return { user, organization, subscription };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return violatedConstraint(error) === 'users_phone_number_idx'
          ? 'phone'
          : 'email';
      }
      throw error;
    }
  }
}
