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
  historyQuery,
  sessionDetail,
  sessionPage,
  type HistoryQuery,
} from './sessionView';
import { StudentSessionDetailService } from './studentDetail/studentDetail.service';
import { StudentSessionHistoryService } from './studentHistory/studentHistory.service';

const studentId = () => Param('studentId', ParseUUIDPipe);

/** Read only: the personal never changes a session. */
@ApiTags(API_TAGS.TRAINING)
@ApiNotFoundResponse({
  description: '`Student not found` or `session_not_found`.',
})
@Controller('organization/students/:studentId/training-sessions')
export class OrganizationSessionsController {
  constructor(
    private readonly historyService: StudentSessionHistoryService,
    private readonly detailService: StudentSessionDetailService,
  ) {}

  @ApiOperation({ summary: 'Session history of a student' })
  @ApiResponse({ status: 200, standardSchema: sessionPage })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  history(
    @CurrentOrganizationId() organizationId: string,
    @studentId() id: string,
    @Query({ schema: historyQuery }) query: HistoryQuery,
  ) {
    return this.historyService.execute(organizationId, id, query);
  }

  @ApiOperation({ summary: 'One session of a student' })
  @ApiResponse({ status: 200, standardSchema: sessionDetail })
  @OrganizationRoute()
  @Get(':id')
  @Header('cache-control', 'no-store')
  find(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.detailService.execute(organizationId, student, id);
  }
}
