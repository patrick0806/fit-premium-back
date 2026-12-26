import { eq, inArray, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  authEmailTokens,
  authRefreshTokenFamilies,
  exercises,
  organizations,
  students,
  trainingPlans,
  trainingSessions,
  users,
} from '@config/database/schema';
import { studentSubject } from '@shared/students/subject';

export interface OrganizationSummary {
  name: string;
  students: number;
  sessions: number;
}

export type Removal = 'removed' | 'not_found' | 'name_mismatch';

/**
 * Erases an organization. The database cascades from `organizations`; only the
 * tables without foreign key are deleted by hand. `uncoveredTables` tells when
 * a new table is reached by neither.
 */
export class OrganizationDeletionRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async summarize(id: string): Promise<OrganizationSummary | null> {
    const [organization] = await this.db
      .select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, id));
    if (!organization) return null;
    return {
      name: organization.name,
      students: await this.db.$count(students, eq(students.organizationId, id)),
      sessions: await this.db.$count(
        trainingSessions,
        eq(trainingSessions.organizationId, id),
      ),
    };
  }

  /** All or nothing. The name is compared with the row locked. */
  remove(id: string, name: string): Promise<Removal> {
    return this.db.transaction(async (tx) => {
      // Also holds back students being registered meanwhile.
      const [organization] = await tx
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, id))
        .for('update');
      if (!organization) return 'not_found';
      if (organization.name !== name) return 'name_mismatch';

      const owners = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.organizationId, id));
      const members = await tx
        .select({ id: students.id })
        .from(students)
        .where(eq(students.organizationId, id));
      const subjects = [
        ...owners.map((owner) => owner.id),
        ...members.map((student) => studentSubject(student.id)),
      ];

      // These point at the media without cascade, and the cascade from the
      // organization would reach the media first.
      await tx
        .delete(trainingSessions)
        .where(eq(trainingSessions.organizationId, id));
      await tx
        .delete(trainingPlans)
        .where(eq(trainingPlans.organizationId, id));
      await tx.delete(exercises).where(eq(exercises.organizationId, id));
      await tx.delete(organizations).where(eq(organizations.id, id));
      if (subjects.length) {
        // The tokens go with their families.
        await tx
          .delete(authRefreshTokenFamilies)
          .where(inArray(authRefreshTokenFamilies.userId, subjects));
        await tx
          .delete(authEmailTokens)
          .where(inArray(authEmailTokens.userId, subjects));
      }
      return 'removed';
    });
  }

  /** Tables pointing at a person or a tenant that the deletion would leave. */
  async uncoveredTables(): Promise<string[]> {
    const { rows } = await this.db.execute<{ name: string }>(sql`
      SELECT DISTINCT c.table_name AS name
        FROM information_schema.columns c
       WHERE c.table_schema = 'public'
         AND c.column_name IN ('organization_id', 'student_id', 'user_id')
         AND c.table_name NOT IN (
               'auth_refresh_token_families',
               'auth_refresh_tokens',
               'auth_email_tokens',
               -- Only platform administrators, who belong to no organization.
               'auth_mfa_totp',
               'auth_mfa_recovery_codes',
               'auth_mfa_failures',
               -- Kept on purpose: the history of what the platform did.
               'platform_audit_events'
             )
         AND NOT EXISTS (
               SELECT 1
                 FROM pg_constraint k
                 JOIN pg_attribute a
                   ON a.attrelid = k.conrelid AND a.attnum = ANY (k.conkey)
                WHERE k.contype = 'f' AND k.confdeltype = 'c'
                  AND k.conrelid = format('%I.%I', c.table_schema, c.table_name)::regclass
                  AND a.attname = c.column_name
                  AND k.confrelid IN (
                        'organizations'::regclass,
                        'users'::regclass,
                        'students'::regclass
                      )
             )
       ORDER BY 1`);
    return rows.map((row) => row.name);
  }
}
