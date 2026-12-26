import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  progressQuery,
  progressResponse,
  type ProgressQuery,
} from '../progress/progress.schema';
import { StudentProgressService } from './studentProgress.service';

@ApiTags(API_TAGS.TRAINING)
@Controller('organization/students/:studentId/progress')
export class StudentProgressController {
  constructor(private readonly service: StudentProgressService) {}

  @ApiOperation({ summary: 'Progress and streak of a student' })
  @ApiResponse({ status: 200, standardSchema: progressResponse })
  @ApiNotFoundResponse({ description: '`Student not found`.' })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  find(
    @CurrentOrganizationId() organizationId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query({ schema: progressQuery }) query: ProgressQuery,
  ) {
    return this.service.execute(organizationId, studentId, query);
  }
}
