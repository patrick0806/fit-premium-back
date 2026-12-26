import { Injectable } from '@nestjs/common';
import { TrainingFrequencyRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { summarizeProgress, type RangeDays } from '@shared/training/progress';
import { sessionDay } from '@shared/training/sessionDay';
import { weeklyStreak } from '@shared/training/weeklyStreak';
import type { ProgressQuery, ProgressResponse } from './progress.schema';

/** Of one student of one organization; the caller resolves who may ask. */
@Injectable()
export class ProgressService {
  constructor(private readonly data: TrainingFrequencyRepository) {}

  execute(
    { organizationId, id }: Pick<StudentPrincipal, 'organizationId' | 'id'>,
    { range }: ProgressQuery,
    now: Date = new Date(),
  ): Promise<ProgressResponse> {
    const today = sessionDay(now);
    const days = range === 'all' ? null : (Number(range) as RangeDays);

    return this.data.read(organizationId, id, async (reader) => {
      const rows = await reader.completedSets();
      const activatedAt = await reader.activatedAt();
      // One per session, not per set.
      const sessions = new Map(rows.map((row) => [row.sessionId, row.day]));
      return {
        ...summarizeProgress(rows, today, days),
        today,
        streak: activatedAt
          ? weeklyStreak({
              activationDay: sessionDay(activatedAt),
              today,
              changes: await reader.changes(),
              suspensions: await reader.suspensions(),
              completedDays: [...sessions.values()],
            })
          : null,
      };
    });
  }
}
