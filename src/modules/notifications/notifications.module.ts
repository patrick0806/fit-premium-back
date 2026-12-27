import { Module } from '@nestjs/common';
import { OrganizationPolicy } from '@shared/polices';
import { SubscriptionsRepository } from '@shared/repository';
import { NotificationsRepository } from '@shared/repository/notifications.repository';
import { NotificationsController } from './contexts/notifications.controller';
import { NotificationsService } from './contexts/notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsRepository,
    SubscriptionsRepository,
    OrganizationPolicy,
    NotificationsService,
  ],
})
export class NotificationsModule {}
