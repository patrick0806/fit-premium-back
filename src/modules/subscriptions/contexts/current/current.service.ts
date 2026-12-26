import { Injectable, NotFoundException } from '@nestjs/common';
import { CATALOG_PLANS } from '@config/database/schema';
import { PlansRepository, SubscriptionsRepository } from '@shared/repository';
import {
  priceCentsOf,
  seatUsage,
  studentLimitOf,
} from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import type { CurrentSubscriptionResponseDto } from './current.schema';

@Injectable()
export class CurrentSubscriptionService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly plansRepository: PlansRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  async execute(
    organizationId: string,
  ): Promise<CurrentSubscriptionResponseDto> {
    const [found, catalog] = await Promise.all([
      this.subscriptionsRepository.findWithActiveStudents(organizationId),
      this.plansRepository.catalog(),
    ]);
    if (!found) {
      throw new NotFoundException('Subscription not found');
    }
    const { subscription, activeStudents } = found;
    return {
      plan: subscription.plan,
      status: subscription.status,
      trialEndsAt: subscription.trialEndsAt.toISOString(),
      blocked: this.access.isBlocked(subscription),
      students: seatUsage(
        studentLimitOf(subscription, catalog),
        activeStudents,
      ),
      priceCents: priceCentsOf(subscription, catalog),
      plans: CATALOG_PLANS.map((plan) => ({ plan, ...catalog[plan] })),
    };
  }
}
