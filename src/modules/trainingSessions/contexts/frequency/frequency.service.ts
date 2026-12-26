import { Injectable } from '@nestjs/common';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import type { FrequencyQuery } from '../frequencyView';
import { MonthlyFrequencyService } from '../monthlyFrequency.service';

/** Of the signed-in student: id and organization come from the session. */
@Injectable()
export class OwnFrequencyService {
  constructor(private readonly frequency: MonthlyFrequencyService) {}

  execute({ organizationId, id }: StudentPrincipal, query: FrequencyQuery) {
    return this.frequency.execute(organizationId, id, query);
  }
}
