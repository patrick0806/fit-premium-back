import { Injectable } from '@nestjs/common';
import { Plan, SubscriptionStatus } from '@config/database/schema';
import {
  organizationNotFound,
  trialInProgress,
} from '@shared/platformAdmin/errors';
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

/**
 * Used by the platform administrator. If billing schedules a change for later,
 * it has to call this again when applying it: students may be activated
 * meanwhile. Changes no status, no trial date and charges nothing.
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
    now: Date = new Date(),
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
        if (
          subscription.status === SubscriptionStatus.TRIAL &&
          subscription.trialEndsAt > now
        ) {
          throw trialInProgress();
        }
        if (activeStudents > studentLimitOf(next, catalog)) {
          throw planLimitExceeded();
        }
        await this.subscriptionsRepository.updatePlan(tx, organizationId, next);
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
