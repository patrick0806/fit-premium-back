import { Controller, Get } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { currentSubscriptionResponse } from './current.schema';
import { CurrentSubscriptionService } from './current.service';

@ApiTags(API_TAGS.ORGANIZATION)
@Controller()
export class CurrentSubscriptionController {
  constructor(private readonly service: CurrentSubscriptionService) {}

  @ApiOperation({
    summary: 'Own subscription and seat usage',
    description: 'Answers also when the organization is blocked.',
  })
  @ApiResponse({ status: 200, standardSchema: currentSubscriptionResponse })
  @ApiNotFoundResponse({ description: 'The organization has no subscription.' })
  @OrganizationRoute({ allowBlocked: true })
  @Get()
  current(@CurrentOrganizationId() organizationId: string) {
    return this.service.execute(organizationId);
  }
}
