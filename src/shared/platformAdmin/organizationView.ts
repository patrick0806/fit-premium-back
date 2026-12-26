import { z } from 'zod';
import { Plan } from '@config/database/schema';
import {
  seatUsage,
  studentLimitOf,
  type PlanCatalog,
} from '@shared/subscriptions/seats';
import type { AdminOrganizationRow } from '@shared/repository/adminOrganizations.repository';
import type { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { SITUATIONS, situationOf } from './situation';

const count = z.number().int().nonnegative();

export const organizationSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  ownerName: z.string(),
  createdAt: z.iso.datetime(),
  plan: z.enum(Plan),
  status: z.enum(SITUATIONS),
  seats: z.object({ active: count, limit: count, available: count }),
  blocked: z.boolean(),
  emailVerified: z.boolean(),
});
export type OrganizationSummaryDto = z.infer<typeof organizationSummary>;

export const toSummary = (
  row: AdminOrganizationRow,
  catalog: PlanCatalog,
  access: SubscriptionAccessService,
  now: Date,
): OrganizationSummaryDto => ({
  id: row.id,
  name: row.name,
  ownerName: row.ownerName,
  createdAt: row.createdAt.toISOString(),
  plan: row.subscription.plan,
  status: situationOf(row.subscription, now),
  seats: seatUsage(
    studentLimitOf(row.subscription, catalog),
    row.activeStudents,
  ),
  blocked: access.isBlocked(row.subscription, now),
  emailVerified: row.emailVerified,
});
