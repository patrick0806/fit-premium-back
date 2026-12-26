import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { organizations, type Organization } from '@config/database/schema';

@Injectable()
export class OrganizationsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async findById(organizationId: string): Promise<Organization | null> {
    const [organization] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId));
    return organization ?? null;
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    const [organization] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slug));
    return organization ?? null;
  }

  /** The owner already sent the new address to the students. */
  async clearStudentAddressNotice(organizationId: string): Promise<void> {
    await this.db
      .update(organizations)
      .set({ studentAddressChangedAt: null })
      .where(eq(organizations.id, organizationId));
  }
}
