import { Injectable } from '@nestjs/common';
import { TrainingFrequencyRepository } from '@shared/repository';
import {
  monthlyFrequency,
  monthPeriod,
} from '@shared/training/monthlyFrequency';
import { sessionDay } from '@shared/training/sessionDay';
import { monthOutOfRange } from '@shared/training/sessionErrors';
import type { FrequencyQuery, FrequencyResponse } from './frequencyView';

/** The same numbers for the student and the personal; each resolves access. */
@Injectable()
export class MonthlyFrequencyService {
  constructor(private readonly frequencies: TrainingFrequencyRepository) {}

  execute(
    organizationId: string,
    studentId: string,
    query: FrequencyQuery,
    now: Date = new Date(),
  ): Promise<FrequencyResponse> {
    const today = sessionDay(now);
    const currentMonth = today.slice(0, 7);
    const month = query.month ?? currentMonth;

    return this.frequencies.read(organizationId, studentId, async (data) => {
      const activatedAt = await data.activatedAt();
      if (!activatedAt) {
        return { frequency: null };
      }
      const activationDay = sessionDay(activatedAt);
      const period = monthPeriod(month, activationDay, today);
      if (!period) {
        throw monthOutOfRange();
      }
      return {
        frequency: {
          month,
          firstMonth: activationDay.slice(0, 7),
          currentMonth,
          until: period.until,
          ...monthlyFrequency({
            period,
            changes: await data.changes(),
            suspensions: await data.suspensions(),
            completed: await data.countCompleted(period),
          }),
        },
      };
    });
  }
}
