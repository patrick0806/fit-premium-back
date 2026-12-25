import { z } from 'zod';
import { planView } from '../../planView';

export const studentPlanResponse = z.object({
  weeklyFrequency: z.number().int().nullable(),
  plan: planView.nullable(),
});
