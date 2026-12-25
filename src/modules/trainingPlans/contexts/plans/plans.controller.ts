import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  assignPlanSchema,
  updatePlanSchema,
  type AssignPlanDto,
  type UpdatePlanDto,
} from '@shared/training/content.schema';
import { AssignPlanService } from './assign/assign.service';
import { studentPlanResponse } from './get/get.schema';
import { GetStudentPlanService } from './get/get.service';
import { RemovePlanService } from './remove/remove.service';
import { UpdatePlanService } from './update/update.service';

const studentPlan = (status = 200) =>
  ApiResponse({ status, standardSchema: studentPlanResponse });
const studentId = () => Param('studentId', ParseUUIDPipe);

@ApiTags(API_TAGS.TRAINING)
@ApiNotFoundResponse({
  description:
    '`Student not found`, `plan_not_found`, `template_not_found` or `exercise_not_found`.',
})
@Controller('organization/students/:studentId/training-plan')
export class StudentPlansController {
  constructor(
    private readonly getService: GetStudentPlanService,
    private readonly assignService: AssignPlanService,
    private readonly updateService: UpdatePlanService,
    private readonly removeService: RemovePlanService,
  ) {}

  @ApiOperation({ summary: 'Plan and weekly frequency of a student' })
  @studentPlan()
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  get(
    @CurrentOrganizationId() organizationId: string,
    @studentId() id: string,
  ) {
    return this.getService.execute(organizationId, id);
  }

  @ApiOperation({ summary: 'Give the student a plan, copied or new' })
  @studentPlan(201)
  @ApiConflictResponse({ description: '`plan_exists` without `replace`.' })
  @OrganizationRoute()
  @Post()
  async assign(
    @CurrentOrganizationId() organizationId: string,
    @studentId() id: string,
    @Body({ schema: assignPlanSchema }) body: AssignPlanDto,
  ) {
    await this.assignService.execute(organizationId, id, body);
    return this.getService.execute(organizationId, id);
  }

  @ApiOperation({ summary: 'Change the plan of a student' })
  @studentPlan()
  @ApiConflictResponse({ description: '`plan_changed`.' })
  @OrganizationRoute()
  @Put()
  async update(
    @CurrentOrganizationId() organizationId: string,
    @studentId() id: string,
    @Body({ schema: updatePlanSchema }) body: UpdatePlanDto,
  ) {
    await this.updateService.execute(organizationId, id, body);
    return this.getService.execute(organizationId, id);
  }

  @ApiOperation({ summary: 'Leave the student without a plan' })
  @ApiNoContentResponse()
  @OrganizationRoute()
  @Delete()
  @HttpCode(204)
  remove(
    @CurrentOrganizationId() organizationId: string,
    @studentId() id: string,
  ) {
    return this.removeService.execute(organizationId, id);
  }
}
