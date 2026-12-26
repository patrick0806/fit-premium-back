import { Global, Module } from '@nestjs/common';
import { OrganizationPolicy } from '@shared/polices';
import {
  PlansRepository,
  PlatformAuditRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { ChangePlanService } from './contexts/changePlan/changePlan.service';
import { CurrentSubscriptionController } from './contexts/current/current.controller';
import { CurrentSubscriptionService } from './contexts/current/current.service';

/** Global: the guard of `@OrganizationRoute()` runs in every module that uses it. */
@Global()
@Module({
  controllers: [CurrentSubscriptionController],
  providers: [
    SubscriptionsRepository,
    PlansRepository,
    PlatformAuditRepository,
    SubscriptionAccessService,
    ChangePlanService,
    CurrentSubscriptionService,
    OrganizationPolicy,
  ],
  exports: [SubscriptionAccessService, ChangePlanService],
})
export class SubscriptionsModule {}
