import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { AdminRoute } from '@shared/decorators/adminRoute.decorator';
import { overviewResponse } from './overview.schema';
import { OverviewService } from './overview.service';

@ApiTags(API_TAGS.ADMIN)
@AdminRoute()
@Controller('overview')
export class OverviewController {
  constructor(private readonly service: OverviewService) {}

  @ApiOperation({ summary: 'Indicators of the platform' })
  @ApiResponse({ status: 200, standardSchema: overviewResponse })
  @Get()
  overview() {
    return this.service.execute();
  }
}
