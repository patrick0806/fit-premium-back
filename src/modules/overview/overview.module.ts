import { Module } from '@nestjs/common';
import { OrganizationPolicy } from '@shared/polices';
import {
  OverviewRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { GetOverviewController } from './contexts/get/get.controller';
import { GetOverviewService } from './contexts/get/get.service';

@Module({
  controllers: [GetOverviewController],
  providers: [
    OverviewRepository,
    SubscriptionsRepository,
    OrganizationPolicy,
    GetOverviewService,
  ],
})
export class OverviewModule {}
