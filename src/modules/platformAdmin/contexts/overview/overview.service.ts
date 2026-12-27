import { Injectable } from '@nestjs/common';
import { Plan } from '@config/database/schema';
import { toSummary } from '@shared/platformAdmin/organizationView';
import { SITUATIONS, type Situation } from '@shared/platformAdmin/situation';
import {
  AdminOrganizationsRepository,
  PlansRepository,
} from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import type { OverviewDto } from './overview.schema';

const DAY = 24 * 60 * 60 * 1000;

/** `YYYY-MM` of the instant in Brasília. */
const monthOf = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).format(date);

/** The current month and the five before it, oldest first. */
function lastSixMonths(now: Date): string[] {
  const [year, month] = monthOf(now).split('-').map(Number);
  return [5, 4, 3, 2, 1, 0].map((back) =>
    new Date(Date.UTC(year, month - 1 - back, 1)).toISOString().slice(0, 7),
  );
}

const tally = <K extends string>(keys: readonly K[], values: K[]) =>
  Object.fromEntries(
    keys.map((key) => [key, values.filter((value) => value === key).length]),
  ) as Record<K, number>;

@Injectable()
export class OverviewService {
  constructor(
    private readonly organizationsRepository: AdminOrganizationsRepository,
    private readonly plansRepository: PlansRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  /** Only what the product knows: no revenue, billing or churn. */
  async execute(now: Date = new Date()): Promise<OverviewDto> {
    const [rows, catalog] = await Promise.all([
      this.organizationsRepository.all(),
      this.plansRepository.catalog(),
    ]);
    const all = rows.map((row) => toSummary(row, catalog, this.access));
    const since = now.getTime() - 30 * DAY;
    const months = rows.map((row) => monthOf(row.createdAt));
    return {
      organizations: all.length,
      byStatus: tally<Situation>(
        SITUATIONS,
        all.map((item) => item.status),
      ),
      byPlan: tally(
        Object.values(Plan),
        all.map((item) => item.plan),
      ),
      newInLast30Days: rows.filter((row) => row.createdAt.getTime() > since)
        .length,
      newByMonth: lastSixMonths(now).map((month) => ({
        month,
        organizations: months.filter((value) => value === month).length,
      })),
      activeStudents: rows.reduce((sum, row) => sum + row.activeStudents, 0),
      atOrAboveLimit: all.filter(
        (item) => item.seats.active >= item.seats.limit,
      ).length,
      recent: all.slice(0, 5),
    };
  }
}
