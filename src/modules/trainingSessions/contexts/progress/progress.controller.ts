import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentRoute } from '@shared/decorators/studentRoute.decorator';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  progressQuery,
  progressResponse,
  type ProgressQuery,
} from './progress.schema';
import { ProgressService } from './progress.service';

@ApiTags(API_TAGS.STUDENT)
@Controller('student/progress')
export class ProgressController {
  constructor(private readonly service: ProgressService) {}

  @ApiOperation({ summary: 'Own progress: totals, evolution and streak' })
  @ApiResponse({ status: 200, standardSchema: progressResponse })
  @StudentRoute()
  @Get()
  @Header('cache-control', 'no-store')
  find(
    @CurrentStudent() student: StudentPrincipal,
    @Query({ schema: progressQuery }) query: ProgressQuery,
  ) {
    return this.service.execute(student, query);
  }
}
