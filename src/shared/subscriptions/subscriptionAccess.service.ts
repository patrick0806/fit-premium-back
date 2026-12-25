import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SubscriptionsRepository } from '@shared/repository/subscriptions.repository';
import { isBlocked, isEnforced, type AccessState } from './access';
import { subscriptionRequired } from './errors';

/** The access policy with the instant configured for the platform. */
@Injectable()
export class SubscriptionAccessService {
  private readonly enforcedFrom: Date | null;

  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    config: ConfigService,
  ) {
    const from = config.get<string>('SUBSCRIPTION_ENFORCED_FROM');
    this.enforcedFrom = from ? new Date(from) : null;
  }

  isBlocked(subscription: AccessState, now: Date = new Date()): boolean {
    return isBlocked(subscription, now, this.enforcedFrom);
  }

  assertAllowed(subscription: AccessState, now: Date = new Date()): void {
    if (this.isBlocked(subscription, now)) {
      throw subscriptionRequired();
    }
  }

  /** Does not read the database while blocking is off. */
  async isOrganizationBlocked(
    organizationId: string,
    now: Date = new Date(),
  ): Promise<boolean> {
    if (!isEnforced(this.enforcedFrom, now)) {
      return false;
    }
    const subscription =
      await this.subscriptionsRepository.findByOrganizationId(organizationId);
    // Every organization has one: without it, fail closed.
    return !subscription || this.isBlocked(subscription, now);
  }

  async assertOrganizationAllowed(
    organizationId: string,
    now: Date = new Date(),
  ): Promise<void> {
    if (await this.isOrganizationBlocked(organizationId, now)) {
      throw subscriptionRequired();
    }
  }
}
