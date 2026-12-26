import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  frequencyQuery,
  frequencyResponse,
  type FrequencyQuery,
} from '../frequencyView';
import { StudentFrequencyService } from './studentFrequency.service';

@ApiTags(API_TAGS.TRAINING)
@Controller('organization/students/:studentId/training-frequency')
export class StudentFrequencyController {
  constructor(private readonly service: StudentFrequencyService) {}

  @ApiOperation({ summary: 'Training frequency of a student in a month' })
  @ApiResponse({ status: 200, standardSchema: frequencyResponse })
  @ApiBadRequestResponse({ description: '`month_out_of_range`.' })
  @ApiNotFoundResponse({ description: '`Student not found`.' })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  find(
    @CurrentOrganizationId() organizationId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query({ schema: frequencyQuery }) query: FrequencyQuery,
  ) {
    return this.service.execute(organizationId, studentId, query);
  }
}
