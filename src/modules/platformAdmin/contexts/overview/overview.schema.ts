import { z } from 'zod';
import { Plan } from '@config/database/schema';
import { organizationSummary } from '@shared/platformAdmin/organizationView';
import { SITUATIONS } from '@shared/platformAdmin/situation';

const count = z.number().int().nonnegative();

export const overviewResponse = z.object({
  organizations: count,
  byStatus: z.record(z.enum(SITUATIONS), count),
  byPlan: z.record(z.enum(Plan), count),
  newInLast30Days: count,
  newByMonth: z.array(z.object({ month: z.string(), organizations: count })),
  activeStudents: count,
  atOrAboveLimit: count,
  recent: z.array(organizationSummary),
});
export type OverviewDto = z.infer<typeof overviewResponse>;
