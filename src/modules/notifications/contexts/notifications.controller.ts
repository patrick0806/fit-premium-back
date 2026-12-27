import { Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { notificationsResponse } from '../notifications.schema';
import { NotificationsService } from './notifications.service';

@ApiTags(API_TAGS.STUDENTS)
@Controller('organization/notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @ApiOperation({ summary: 'Latest things the own students did' })
  @ApiResponse({ status: 200, standardSchema: notificationsResponse })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  list(@CurrentOrganizationId() organizationId: string) {
    return this.service.list(organizationId);
  }

  @ApiOperation({ summary: 'Mark everything until now as seen' })
  @ApiResponse({ status: 204 })
  @OrganizationRoute()
  @Post('seen')
  @HttpCode(204)
  seen(@CurrentOrganizationId() organizationId: string) {
    return this.service.markSeen(organizationId);
  }
}
