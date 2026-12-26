import {
  Plan,
  type CatalogPlan,
  type Subscription,
} from '@config/database/schema';

/** Limit and price of each plan of the catalog. */
export type PlanCatalog = Record<
  CatalogPlan,
  { studentLimit: number; priceCents: number }
>;

type PlanOf = Pick<Subscription, 'plan' | 'customStudentLimit' | 'customPriceCents'>;

/** Active students allowed: negotiated in Business, of the catalog otherwise. */
export function studentLimitOf(
  subscription: PlanOf,
  catalog: PlanCatalog,
): number {
  return subscription.plan === Plan.BUSINESS
    ? subscription.customStudentLimit!
    : catalog[subscription.plan].studentLimit;
}

/** Indicative monthly price; `null` for a Business without one. */
export function priceCentsOf(
  subscription: PlanOf,
  catalog: PlanCatalog,
): number | null {
  return subscription.plan === Plan.BUSINESS
    ? subscription.customPriceCents
    : catalog[subscription.plan].priceCents;
}

export function seatUsage(limit: number, active: number) {
  return { active, limit, available: Math.max(0, limit - active) };
}

export const hasFreeSeat = (limit: number, active: number) =>
  seatUsage(limit, active).available > 0;
