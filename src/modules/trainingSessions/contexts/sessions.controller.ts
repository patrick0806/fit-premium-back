import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentRoute } from '@shared/decorators/studentRoute.decorator';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { CompleteSessionService } from './complete/complete.service';
import { CurrentSessionService } from './current/current.service';
import { SessionDetailService } from './detail/detail.service';
import { feedbackSchema, type FeedbackDto } from './feedback/feedback.schema';
import { SessionFeedbackService } from './feedback/feedback.service';
import { SessionHistoryService } from './history/history.service';
import { markSetSchema, type MarkSetDto } from './markSet/markSet.schema';
import { MarkSetService } from './markSet/markSet.service';
import { SessionMediaService } from './media/media.service';
import {
  historyQuery,
  sessionDetail,
  sessionPage,
  type HistoryQuery,
} from './sessionView';
import { startSessionSchema, type StartSessionDto } from './start/start.schema';
import { StartSessionService } from './start/start.service';
import { UnmarkSetService } from './unmarkSet/unmarkSet.service';
import { ownMediaResponse } from '@shared/exercises/ownMedia.schema';

const detail = (status = 200) =>
  ApiResponse({ status, standardSchema: sessionDetail });
const uuid = (name: string) => Param(name, ParseUUIDPipe);
const setNumber = () => Param('number', ParseIntPipe);

@ApiTags(API_TAGS.STUDENT)
@ApiNotFoundResponse({
  description: '`session_not_found`, `set_not_found` or `workout_not_found`.',
})
@Controller('student/training-sessions')
export class StudentSessionsController {
  constructor(
    private readonly startService: StartSessionService,
    private readonly currentService: CurrentSessionService,
    private readonly historyService: SessionHistoryService,
    private readonly detailService: SessionDetailService,
    private readonly markService: MarkSetService,
    private readonly unmarkService: UnmarkSetService,
    private readonly completeService: CompleteSessionService,
    private readonly mediaService: SessionMediaService,
    private readonly feedbackService: SessionFeedbackService,
  ) {}

  @ApiOperation({ summary: 'Start a workout of the own plan' })
  @detail(201)
  @ApiConflictResponse({ description: '`session_in_progress`.' })
  @StudentRoute()
  @Post()
  @Header('cache-control', 'no-store')
  start(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: startSessionSchema }) body: StartSessionDto,
  ) {
    return this.startService.execute(student, body);
  }

  @ApiOperation({ summary: 'Session open today, if any' })
  @ApiResponse({
    status: 200,
    standardSchema: z.object({ session: sessionDetail.nullable() }),
  })
  @StudentRoute()
  @Get('current')
  @Header('cache-control', 'no-store')
  current(@CurrentStudent() student: StudentPrincipal) {
    return this.currentService.execute(student);
  }

  @ApiOperation({ summary: 'Own session history' })
  @ApiResponse({ status: 200, standardSchema: sessionPage })
  @StudentRoute()
  @Get()
  @Header('cache-control', 'no-store')
  history(
    @CurrentStudent() student: StudentPrincipal,
    @Query({ schema: historyQuery }) query: HistoryQuery,
  ) {
    return this.historyService.execute(student, query);
  }

  @ApiOperation({ summary: 'One own session' })
  @detail()
  @StudentRoute()
  @Get(':id')
  @Header('cache-control', 'no-store')
  find(@CurrentStudent() student: StudentPrincipal, @uuid('id') id: string) {
    return this.detailService.execute(student, id);
  }

  @ApiOperation({ summary: 'Mark a set done or change its values' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: '`session_closed`.' })
  @StudentRoute()
  @Put(':id/exercises/:exerciseId/sets/:number')
  @HttpCode(204)
  mark(
    @CurrentStudent() student: StudentPrincipal,
    @uuid('id') sessionId: string,
    @uuid('exerciseId') exerciseId: string,
    @setNumber() number: number,
    @Body({ schema: markSetSchema }) body: MarkSetDto,
  ) {
    const address = { sessionId, exerciseId, setNumber: number };
    return this.markService.execute(student, address, body);
  }

  @ApiOperation({ summary: 'Unmark a set' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: '`session_closed`.' })
  @StudentRoute()
  @Delete(':id/exercises/:exerciseId/sets/:number')
  @HttpCode(204)
  unmark(
    @CurrentStudent() student: StudentPrincipal,
    @uuid('id') sessionId: string,
    @uuid('exerciseId') exerciseId: string,
    @setNumber() number: number,
  ) {
    const address = { sessionId, exerciseId, setNumber: number };
    return this.unmarkService.execute(student, address);
  }

  @ApiOperation({ summary: 'Complete the session' })
  @detail()
  @ApiConflictResponse({
    description: '`last_set_pending` or `session_closed`.',
  })
  @StudentRoute()
  @Post(':id/complete')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  complete(
    @CurrentStudent() student: StudentPrincipal,
    @uuid('id') id: string,
  ) {
    return this.completeService.execute(student, id);
  }

  @ApiOperation({ summary: 'Say how a completed workout was' })
  @ApiNoContentResponse()
  @ApiConflictResponse({
    description: '`session_not_completed` or `feedback_closed`.',
  })
  @StudentRoute()
  @Put(':id/feedback')
  @HttpCode(204)
  feedback(
    @CurrentStudent() student: StudentPrincipal,
    @uuid('id') id: string,
    @Body({ schema: feedbackSchema }) body: FeedbackDto,
  ) {
    return this.feedbackService.execute(student, id, body);
  }

  @ApiOperation({ summary: 'Temporary address of a file of the open session' })
  @ApiResponse({ status: 200, standardSchema: ownMediaResponse })
  @ApiNotFoundResponse({
    description: '`session_not_found` or `media_not_found`.',
  })
  @StudentRoute()
  @Get(':id/exercises/:exerciseId/media')
  @Header('cache-control', 'no-store')
  media(
    @CurrentStudent() student: StudentPrincipal,
    @uuid('id') sessionId: string,
    @uuid('exerciseId') exerciseId: string,
  ) {
    return this.mediaService.execute(student, sessionId, exerciseId);
  }
}
