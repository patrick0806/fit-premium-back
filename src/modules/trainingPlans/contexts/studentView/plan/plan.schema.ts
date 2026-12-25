import { z } from 'zod';
import { workoutView } from '../../planView';

export const ownPlanResponse = z.object({
  plan: z
    .object({
      name: z.string(),
      weeklyFrequency: z.number().int().nullable(),
      workouts: z.array(workoutView),
    })
    .nullable(),
});
export type OwnPlanResponse = z.infer<typeof ownPlanResponse>;
