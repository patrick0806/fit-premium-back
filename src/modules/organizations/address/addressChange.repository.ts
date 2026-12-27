import { and, eq, gt, inArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  organizations,
  studentLinks,
  students,
  StudentStatus,
} from '@config/database/schema';
import type { PlatformAuditRepository } from '@shared/repository/platformAudit.repository';
import { isUniqueViolation } from '@shared/utils/isUniqueViolation.util';

export type AddressChangeOutcome =
  'changed' | 'not_found' | 'current_mismatch' | 'taken';

export class OrganizationAddressRepository {
  constructor(
    private readonly db: NodePgDatabase,
    private readonly audit: PlatformAuditRepository,
  ) {}

  /** What a change of the address of this organization would touch. */
  async summarize(organizationId: string, now: Date) {
    const [organization] = await this.db
      .select({ slug: organizations.slug })
      .from(organizations)
      .where(eq(organizations.id, organizationId));
    if (!organization) return null;
    const ofOrganization = eq(students.organizationId, organizationId);
    const [activeStudents, openLinks] = await Promise.all([
      this.db.$count(
        students,
        and(
          ofOrganization,
          inArray(students.status, [
            StudentStatus.ACTIVE,
            StudentStatus.ANAMNESIS_ONLY,
          ]),
        ),
      ),
      this.db.$count(
        studentLinks,
        and(
          gt(studentLinks.expiresAt, now),
          inArray(
            studentLinks.studentId,
            this.db
              .select({ id: students.id })
              .from(students)
              .where(ofOrganization),
          ),
        ),
      ),
    ]);
    return { slug: organization.slug, activeStudents, openLinks };
  }

  async isTaken(slug: string): Promise<boolean> {
    return (
      (await this.db.$count(organizations, eq(organizations.slug, slug))) > 0
    );
  }

  /**
   * The new address, the open links expired, the notice and the record, all or
   * nothing. The unique index decides a dispute for the same address.
   */
  async change(
    organizationId: string,
    current: string,
    next: string,
    now: Date,
  ): Promise<AddressChangeOutcome> {
    try {
      return await this.db.transaction(async (tx) => {
        const [organization] = await tx
          .select({ slug: organizations.slug })
          .from(organizations)
          .where(eq(organizations.id, organizationId))
          .for('update');
        if (!organization) return 'not_found';
        if (organization.slug !== current) return 'current_mismatch';

        const ids = tx
          .select({ id: students.id })
          .from(students)
          .where(eq(students.organizationId, organizationId));
        const hasStudents =
          (await tx.$count(
            students,
            eq(students.organizationId, organizationId),
          )) > 0;
        await tx
          .update(organizations)
          .set({
            slug: next,
            updatedAt: now,
            ...(hasStudents && { studentAddressChangedAt: now }),
          })
          .where(eq(organizations.id, organizationId));
        // Expired, not removed: it is what shows as "expired invite".
        await tx
          .update(studentLinks)
          .set({ expiresAt: now })
          .where(
            and(
              gt(studentLinks.expiresAt, now),
              inArray(studentLinks.studentId, ids),
            ),
          );
        // No addresses: they carry the name, and the record outlives it.
        await this.audit.record(
          {
            actorOrigin: 'operator',
            action: 'organization.slug_changed',
            organizationId,
          },
          tx,
        );
        return 'changed';
      });
    } catch (error) {
      if (isUniqueViolation(error)) return 'taken';
      throw error;
    }
  }
}
