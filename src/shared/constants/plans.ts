import { Plan } from '@config/database/schema';

/** Active students allowed by each plan. The plans differ in nothing else. */
export const PLAN_STUDENT_LIMITS: Readonly<Record<Plan, number>> = {
  [Plan.BASIC]: 10,
  [Plan.STANDARD]: 30,
};
