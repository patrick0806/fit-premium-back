import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  ApiConflictResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { AdminRoute } from '@shared/decorators/adminRoute.decorator';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { PlansRepository } from '@shared/repository';
import { historySchema, type HistoryDto } from '../history/history.schema';
import { HistoryService } from '../history/history.service';
import {
  catalogResponse,
  updateCatalogSchema,
  type CatalogDto,
} from './plans.schema';
import { UpdateCatalogService } from './update/update.service';

@ApiTags(API_TAGS.ADMIN)
@AdminRoute()
@Controller('plans')
export class AdminPlansController {
  constructor(
    private readonly plansRepository: PlansRepository,
    private readonly updateService: UpdateCatalogService,
    private readonly historyService: HistoryService,
  ) {}

  @ApiOperation({ summary: 'Catalog of plans' })
  @ApiResponse({ status: 200, standardSchema: catalogResponse })
  @Get()
  catalog() {
    return this.plansRepository.catalog();
  }

  @ApiOperation({ summary: 'Changes of the catalog' })
  @Get('history')
  history(@Query({ schema: historySchema }) query: HistoryDto) {
    return this.historyService.ofCatalog(query);
  }

  @ApiOperation({ summary: 'Change limits and indicative prices' })
  @ApiResponse({ status: 200, standardSchema: catalogResponse })
  @ApiConflictResponse({ description: '`plan_limit_below_usage`.' })
  @Put()
  update(
    @CurrentUser() admin: AuthUser,
    @Body({ schema: updateCatalogSchema }) body: CatalogDto,
  ) {
    return this.updateService.execute(body, admin.id);
  }
}
