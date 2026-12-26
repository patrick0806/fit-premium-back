import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ChangePlanService } from '@modules/subscriptions/contexts/changePlan/changePlan.service';
import { API_TAGS } from '@shared/constants';
import { AdminRoute } from '@shared/decorators/adminRoute.decorator';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { historySchema, type HistoryDto } from '../history/history.schema';
import { HistoryService } from '../history/history.service';
import {
  changePlanSchema,
  type ChangePlanDto,
} from './changePlan/changePlan.schema';
import { organizationDetailResponse } from './detail/detail.schema';
import { OrganizationDetailService } from './detail/detail.service';
import {
  listOrganizationsResponse,
  listOrganizationsSchema,
  type ListOrganizationsDto,
} from './list/list.schema';
import { ListOrganizationsService } from './list/list.service';

const id = () => Param('id', ParseUUIDPipe);

/** The identifier names the organization acted on, never the author's. */
@ApiTags(API_TAGS.ADMIN)
@AdminRoute()
@Controller('organizations')
export class AdminOrganizationsController {
  constructor(
    private readonly listService: ListOrganizationsService,
    private readonly detailService: OrganizationDetailService,
    private readonly changePlanService: ChangePlanService,
    private readonly historyService: HistoryService,
  ) {}

  @ApiOperation({ summary: 'Organizations of the platform' })
  @ApiResponse({ status: 200, standardSchema: listOrganizationsResponse })
  @Get()
  list(
    @Query({ schema: listOrganizationsSchema }) query: ListOrganizationsDto,
  ) {
    return this.listService.execute(query);
  }

  @ApiOperation({ summary: 'One organization, with student counts only' })
  @ApiResponse({ status: 200, standardSchema: organizationDetailResponse })
  @ApiNotFoundResponse()
  @Get(':id')
  detail(@id() organizationId: string, @CurrentUser() admin: AuthUser) {
    return this.detailService.execute(organizationId, admin.id);
  }

  @ApiOperation({ summary: 'Plan changes of the organization' })
  @Get(':id/history')
  history(
    @id() organizationId: string,
    @Query({ schema: historySchema }) query: HistoryDto,
  ) {
    return this.historyService.ofOrganization(organizationId, query);
  }

  @ApiOperation({ summary: 'Change the plan of an organization' })
  @ApiNoContentResponse()
  @ApiConflictResponse({
    description: '`trial_in_progress` or `plan_limit_exceeded`.',
  })
  @Put(':id/plan')
  @HttpCode(204)
  async changePlan(
    @id() organizationId: string,
    @CurrentUser() admin: AuthUser,
    @Body({ schema: changePlanSchema }) body: ChangePlanDto,
  ): Promise<void> {
    await this.changePlanService.execute(organizationId, body, admin.id);
  }
}
