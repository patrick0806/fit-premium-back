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

  async findByStudentAccessCode(code: string): Promise<Organization | null> {
    const [organization] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.studentAccessCode, code));
    return organization ?? null;
  }
}
