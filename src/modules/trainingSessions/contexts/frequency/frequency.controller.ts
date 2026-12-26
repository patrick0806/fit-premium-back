import { Controller, Get, Header, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentRoute } from '@shared/decorators/studentRoute.decorator';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  frequencyQuery,
  frequencyResponse,
  type FrequencyQuery,
} from '../frequencyView';
import { OwnFrequencyService } from './frequency.service';

@ApiTags(API_TAGS.STUDENT)
@Controller('student/training-frequency')
export class OwnFrequencyController {
  constructor(private readonly service: OwnFrequencyService) {}

  @ApiOperation({ summary: 'Own training frequency of a month' })
  @ApiResponse({ status: 200, standardSchema: frequencyResponse })
  @ApiBadRequestResponse({ description: '`month_out_of_range`.' })
  @StudentRoute()
  @Get()
  @Header('cache-control', 'no-store')
  find(
    @CurrentStudent() student: StudentPrincipal,
    @Query({ schema: frequencyQuery }) query: FrequencyQuery,
  ) {
    return this.service.execute(student, query);
  }
}
