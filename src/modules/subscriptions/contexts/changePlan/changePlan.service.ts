import { Injectable } from '@nestjs/common';
import { Plan, SubscriptionStatus } from '@config/database/schema';
import { organizationNotFound } from '@shared/platformAdmin/errors';
import {
  PlatformAuditRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { planLimitExceeded } from '@shared/subscriptions/errors';
import { priceCentsOf, studentLimitOf } from '@shared/subscriptions/seats';

export interface PlanChange {
  plan: Plan;
  /** Negotiated, only for `BUSINESS`. */
  studentLimit?: number;
  priceCents?: number | null;
  reason: string;
}

/** The free plan and the free status go together; a suspension stays. */
function statusFor(plan: Plan, status: SubscriptionStatus) {
  if (status === SubscriptionStatus.SUSPENDED) return status;
  if (plan === Plan.FREE) return SubscriptionStatus.FREE;
  return status === SubscriptionStatus.FREE
    ? SubscriptionStatus.ACTIVE
    : status;
}

/**
 * Used by the platform administrator. If billing schedules a change for later,
 * it has to call this again when applying it: students may be activated
 * meanwhile. Charges nothing.
 */
@Injectable()
export class ChangePlanService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly audit: PlatformAuditRepository,
  ) {}

  /** Refused while the active students do not fit. Nobody is suspended. */
  execute(
    organizationId: string,
    { plan, studentLimit, priceCents, reason }: PlanChange,
    actorUserId: string,
  ): Promise<void> {
    const business = plan === Plan.BUSINESS;
    const next = {
      plan,
      customStudentLimit: business ? studentLimit! : null,
      customPriceCents: business ? (priceCents ?? null) : null,
    };
    return this.subscriptionsRepository.withSubscriptionLock(
      organizationId,
      async (locked) => {
        if (!locked) {
          throw organizationNotFound();
        }
        const { subscription, catalog, activeStudents, tx } = locked;
        if (
          subscription.plan === next.plan &&
          subscription.customStudentLimit === next.customStudentLimit &&
          subscription.customPriceCents === next.customPriceCents
        ) {
          return;
        }
        if (activeStudents > studentLimitOf(next, catalog)) {
          throw planLimitExceeded();
        }
        await this.subscriptionsRepository.updatePlan(tx, organizationId, {
          ...next,
          status: statusFor(plan, subscription.status),
        });
        const describe = (of: typeof next) => ({
          plan: of.plan,
          studentLimit: studentLimitOf(of, catalog),
          priceCents: priceCentsOf(of, catalog),
        });
        await this.audit.record(
          {
            actorUserId,
            actorOrigin: 'admin',
            action: 'organization.plan_changed',
            organizationId,
            before: describe(subscription),
            after: describe(next),
            reason,
          },
          tx,
        );
      },
    );
  }
}
