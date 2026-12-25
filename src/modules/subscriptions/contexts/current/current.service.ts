import { Injectable, NotFoundException } from '@nestjs/common';
import { SubscriptionsRepository } from '@shared/repository';
import { seatUsage } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import type { CurrentSubscriptionResponseDto } from './current.schema';

@Injectable()
export class CurrentSubscriptionService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  async execute(
    organizationId: string,
  ): Promise<CurrentSubscriptionResponseDto> {
    const [subscription, active] = await Promise.all([
      this.subscriptionsRepository.findByOrganizationId(organizationId),
      this.subscriptionsRepository.countActiveStudents(organizationId),
    ]);
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    return {
      plan: subscription.plan,
      status: subscription.status,
      trialEndsAt: subscription.trialEndsAt.toISOString(),
      blocked: this.access.isBlocked(subscription),
      students: seatUsage(subscription.plan, active),
    };
  }
}
