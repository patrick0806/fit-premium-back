import type { Plan } from '@config/database/schema';
import { PLAN_STUDENT_LIMITS } from '@shared/constants/plans';

export function seatUsage(plan: Plan, active: number) {
  const limit = PLAN_STUDENT_LIMITS[plan];
  return { active, limit, available: Math.max(0, limit - active) };
}

export const hasFreeSeat = (plan: Plan, active: number) =>
  seatUsage(plan, active).available > 0;
