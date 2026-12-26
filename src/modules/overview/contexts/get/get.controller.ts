import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { overviewResponse } from './get.schema';
import { GetOverviewService } from './get.service';

@ApiTags(API_TAGS.TRAINING)
@Controller('organization/overview')
export class GetOverviewController {
  constructor(private readonly service: GetOverviewService) {}

  @ApiOperation({ summary: 'Activity and adherence of the own students' })
  @ApiResponse({ status: 200, standardSchema: overviewResponse })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  find(@CurrentOrganizationId() organizationId: string) {
    return this.service.execute(organizationId);
  }
}
