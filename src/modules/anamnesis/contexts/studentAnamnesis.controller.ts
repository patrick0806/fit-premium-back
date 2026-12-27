import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentAccountRoute } from '@shared/decorators/studentRoute.decorator';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  anamnesesResponse,
  answerSchema,
  type AnswerDto,
} from '../anamnesis.schema';
import { AnswerAnamnesisService } from './answer/answer.service';
import { ListAnamnesesService } from './list/list.service';

@ApiTags(API_TAGS.STUDENT)
@Controller('student/anamnesis')
export class OwnAnamnesisController {
  constructor(
    private readonly listService: ListAnamnesesService,
    private readonly answerService: AnswerAnamnesisService,
  ) {}

  @ApiOperation({ summary: 'Own requests and answers' })
  @ApiResponse({ status: 200, standardSchema: anamnesesResponse })
  @StudentAccountRoute()
  @Get()
  @Header('cache-control', 'no-store')
  list(@CurrentStudent() student: StudentPrincipal) {
    return this.listService.execute(student.organizationId, student.id);
  }

  @ApiOperation({ summary: 'Consent and answer the anamnesis' })
  @ApiNoContentResponse()
  @ApiConflictResponse({
    description: '`anamnesis_not_requested` or `legal_outdated`.',
  })
  @StudentAccountRoute()
  @Post()
  @HttpCode(204)
  answer(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: answerSchema }) body: AnswerDto,
  ) {
    return this.answerService.execute(student, body);
  }
}
