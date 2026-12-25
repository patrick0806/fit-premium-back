import { Injectable, NotFoundException } from '@nestjs/common';
import type { Plan } from '@config/database/schema';
import { PLAN_STUDENT_LIMITS } from '@shared/constants';
import { SubscriptionsRepository } from '@shared/repository';
import { planLimitExceeded } from '@shared/subscriptions/errors';

/**
 * Without a route until billing. If billing schedules a change for later, it
 * has to call this again when applying it: students may be activated meanwhile.
 */
@Injectable()
export class ChangePlanService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
  ) {}

  /** Refused while the active students do not fit. Nobody is suspended. */
  execute(organizationId: string, plan: Plan): Promise<void> {
    return this.subscriptionsRepository.withSubscriptionLock(
      organizationId,
      async (locked) => {
        if (!locked) {
          throw new NotFoundException('Subscription not found');
        }
        if (locked.subscription.plan === plan) {
          return;
        }
        if (locked.activeStudents > PLAN_STUDENT_LIMITS[plan]) {
          throw planLimitExceeded();
        }
        await this.subscriptionsRepository.updatePlan(
          locked.tx,
          organizationId,
          plan,
        );
      },
    );
  }
}
