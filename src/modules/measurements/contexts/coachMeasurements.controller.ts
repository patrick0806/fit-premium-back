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
import { MeasurementAuthor } from '@config/database/schema';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  measurementResponse,
  measurementSchema,
  measurementsResponse,
  type MeasurementDto,
} from '../measurements.schema';
import { MeasurementRecordsService } from './records/records.service';

const target = (organizationId: string, studentId: string) => ({
  organizationId,
  studentId,
  author: MeasurementAuthor.COACH,
});
const studentId = () => Param('studentId', ParseUUIDPipe);
const id = () => Param('id', ParseUUIDPipe);
const record = (status = 200) =>
  ApiResponse({ status, standardSchema: measurementResponse });

@ApiTags(API_TAGS.STUDENTS)
@ApiNotFoundResponse({
  description: '`Student not found` or `measurement_not_found`.',
})
@Controller('organization/students/:studentId/measurements')
export class CoachMeasurementsController {
  constructor(private readonly records: MeasurementRecordsService) {}

  @ApiOperation({ summary: 'Measures of a student' })
  @ApiResponse({ status: 200, standardSchema: measurementsResponse })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  list(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
  ) {
    return this.records.list(target(organizationId, student));
  }

  @ApiOperation({ summary: 'Record measures of a student' })
  @record(201)
  @ApiConflictResponse({ description: '`health_consent_missing`.' })
  @OrganizationRoute()
  @Post()
  create(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
    @Body({ schema: measurementSchema }) body: MeasurementDto,
  ) {
    return this.records.create(target(organizationId, student), body);
  }

  @ApiOperation({ summary: 'Change a record' })
  @record()
  @OrganizationRoute()
  @Put(':id')
  update(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
    @id() recordId: string,
    @Body({ schema: measurementSchema }) body: MeasurementDto,
  ) {
    return this.records.update(target(organizationId, student), recordId, body);
  }

  @ApiOperation({ summary: 'Delete a record' })
  @ApiNoContentResponse()
  @OrganizationRoute()
  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
    @id() recordId: string,
  ) {
    return this.records.remove(target(organizationId, student), recordId);
  }
}
