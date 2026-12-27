import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { exportOrganization } from '@modules/organizations/privacy/organizationExport';
import { exportStudent } from '@modules/organizations/privacy/studentExport';

/** The same reading the operator does with `privacy:export`. */
@Injectable()
export class DataExportRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  organization(id: string) {
    return exportOrganization(this.db, id);
  }

  student(id: string) {
    return exportStudent(this.db, id);
  }
}
