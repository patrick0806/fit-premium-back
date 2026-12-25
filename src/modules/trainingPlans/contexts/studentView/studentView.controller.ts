import { Controller, Get, Header, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentRoute } from '@shared/decorators/studentRoute.decorator';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { ownMediaResponse } from '@shared/exercises/ownMedia.schema';
import { ViewOwnMediaService } from './media/media.service';
import { ownPlanResponse } from './plan/plan.schema';
import { ViewOwnPlanService } from './plan/plan.service';

@ApiTags(API_TAGS.STUDENT)
@Controller('student/training-plan')
export class StudentPlanViewController {
  constructor(
    private readonly planService: ViewOwnPlanService,
    private readonly mediaService: ViewOwnMediaService,
  ) {}

  @ApiOperation({ summary: 'Own training plan' })
  @ApiResponse({ status: 200, standardSchema: ownPlanResponse })
  @StudentRoute()
  @Get()
  @Header('cache-control', 'no-store')
  plan(@CurrentStudent() student: StudentPrincipal) {
    return this.planService.execute(student);
  }

  @ApiOperation({ summary: 'Temporary address of the file of an own exercise' })
  @ApiResponse({ status: 200, standardSchema: ownMediaResponse })
  @ApiNotFoundResponse({ description: '`media_not_found`.' })
  @StudentRoute()
  @Get('exercises/:itemId/media')
  @Header('cache-control', 'no-store')
  media(
    @CurrentStudent() student: StudentPrincipal,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.mediaService.execute(student, itemId);
  }
}
