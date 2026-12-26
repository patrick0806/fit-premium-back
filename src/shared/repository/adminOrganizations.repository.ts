import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  desc,
  eq,
  getColumns,
  gt,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  organizations,
  StudentStatus,
  students,
  SubscriptionStatus,
  subscriptions,
  UserRole,
  users,
  type Plan,
  type Subscription,
} from '@config/database/schema';
import type { Situation } from '@shared/platformAdmin/situation';
import { containsText } from './textSearch';

export interface AdminOrganizationRow {
  id: string;
  name: string;
  cnpj: string | null;
  createdAt: Date;
  ownerName: string;
  ownerEmail: string;
  ownerPhoneNumber: string | null;
  emailVerified: boolean;
  subscription: Subscription;
  activeStudents: number;
}

export interface OrganizationQuery {
  search?: string;
  status?: Situation;
  plan?: Plan;
  page: number;
  pageSize: number;
}

/**
 * Reads across organizations, for the platform only. Of students it answers
 * nothing but counts.
 */
@Injectable()
export class AdminOrganizationsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Every organization, newest first, for the overview. */
  all(): Promise<AdminOrganizationRow[]> {
    return this.select().orderBy(...newestFirst);
  }

  async list(
    query: OrganizationQuery,
    now: Date,
  ): Promise<{ rows: AdminOrganizationRow[]; total: number }> {
    const where = and(
      query.search ? matching(query.search) : undefined,
      query.status ? inSituation(query.status, now) : undefined,
      query.plan ? eq(subscriptions.plan, query.plan) : undefined,
    );
    const [rows, [{ total }]] = await Promise.all([
      this.select()
        .where(where)
        .orderBy(...newestFirst)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(organizations)
        .innerJoin(subscriptions, ofOrganization)
        .innerJoin(users, isOwner)
        .where(where),
    ]);
    return { rows, total };
  }

  async findById(id: string): Promise<AdminOrganizationRow | null> {
    const [row] = await this.select().where(eq(organizations.id, id));
    return row ?? null;
  }

  async studentCounts(
    organizationId: string,
  ): Promise<Record<StudentStatus, number>> {
    const rows = await this.db
      .select({ status: students.status, total: sql<number>`count(*)::int` })
      .from(students)
      .where(eq(students.organizationId, organizationId))
      .groupBy(students.status);
    const totals = { PENDING: 0, ACTIVE: 0, SUSPENDED: 0 };
    for (const { status, total } of rows) {
      totals[status] = total;
    }
    return totals;
  }

  private select() {
    return this.db
      .select({
        id: organizations.id,
        name: organizations.name,
        cnpj: organizations.cnpj,
        createdAt: organizations.createdAt,
        ownerName: users.name,
        ownerEmail: users.email,
        ownerPhoneNumber: users.phoneNumber,
        emailVerified: users.emailVerified,
        subscription: getColumns(subscriptions),
        activeStudents: sql<number>`(
          SELECT count(*)::int FROM ${students}
           WHERE ${students.organizationId} = ${organizations.id}
             AND ${students.status} = ${StudentStatus.ACTIVE})`,
      })
      .from(organizations)
      .innerJoin(subscriptions, ofOrganization)
      .innerJoin(users, isOwner)
      .$dynamic();
  }
}

const ofOrganization = eq(subscriptions.organizationId, organizations.id);
const isOwner = and(
  eq(users.organizationId, organizations.id),
  eq(users.role, UserRole.USER),
)!;
const newestFirst = [desc(organizations.createdAt), desc(organizations.id)];

const matching = (search: string) =>
  or(
    containsText(organizations.name, search),
    containsText(users.name, search),
    containsText(users.email, search),
  );

function inSituation(situation: Situation, now: Date): SQL | undefined {
  const trial = eq(subscriptions.status, SubscriptionStatus.TRIAL);
  if (situation === 'TRIAL') {
    return and(trial, gt(subscriptions.trialEndsAt, now));
  }
  if (situation === 'TRIAL_ENDED') {
    return and(trial, lte(subscriptions.trialEndsAt, now));
  }
  return eq(subscriptions.status, situation as SubscriptionStatus);
}
