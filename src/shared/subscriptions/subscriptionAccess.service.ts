import { Injectable } from '@nestjs/common';
import { SubscriptionsRepository } from '@shared/repository/subscriptions.repository';
import { isBlocked, type AccessState } from './access';
import { subscriptionRequired } from './errors';

/** The access policy of the platform. */
@Injectable()
export class SubscriptionAccessService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
  ) {}

  isBlocked(subscription: AccessState): boolean {
    return isBlocked(subscription);
  }

  assertAllowed(subscription: AccessState): void {
    if (this.isBlocked(subscription)) {
      throw subscriptionRequired();
    }
  }

  async isOrganizationBlocked(organizationId: string): Promise<boolean> {
    const subscription =
      await this.subscriptionsRepository.findByOrganizationId(organizationId);
    // Every organization has one: without it, fail closed.
    return !subscription || this.isBlocked(subscription);
  }

  async assertOrganizationAllowed(organizationId: string): Promise<void> {
    if (await this.isOrganizationBlocked(organizationId)) {
      throw subscriptionRequired();
    }
  }
}
