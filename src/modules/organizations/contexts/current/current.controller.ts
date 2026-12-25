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
import { currentOrganizationResponse } from './current.schema';
import { CurrentOrganizationService } from './current.service';

@ApiTags(API_TAGS.ORGANIZATION)
@Controller()
export class CurrentOrganizationController {
  constructor(private readonly service: CurrentOrganizationService) {}

  @ApiOperation({
    summary: 'Own organization',
    description: 'The organization of the signed-in owner. There is no other to choose.',
  })
  @ApiResponse({ status: 200, standardSchema: currentOrganizationResponse })
  @ApiNotFoundResponse({ description: 'The organization no longer exists.' })
  @OrganizationRoute()
  @Get()
  current(@CurrentOrganizationId() organizationId: string) {
    return this.service.execute(organizationId);
  }
}
