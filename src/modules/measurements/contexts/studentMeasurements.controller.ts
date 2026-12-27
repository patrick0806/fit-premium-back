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
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { MeasurementAuthor } from '@config/database/schema';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import {
  StudentAccountRoute,
  StudentRoute,
} from '@shared/decorators/studentRoute.decorator';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  consentSchema,
  measurementResponse,
  measurementSchema,
  measurementsResponse,
  type ConsentDto,
  type MeasurementDto,
} from '../measurements.schema';
import { HealthConsentService } from './consent/consent.service';
import { MeasurementRecordsService } from './records/records.service';

const own = ({ organizationId, id }: StudentPrincipal) => ({
  organizationId,
  studentId: id,
  author: MeasurementAuthor.STUDENT,
});
const id = () => Param('id', ParseUUIDPipe);
const record = (status = 200) =>
  ApiResponse({ status, standardSchema: measurementResponse });

@ApiTags(API_TAGS.STUDENT)
@Controller('student')
export class OwnMeasurementsController {
  constructor(
    private readonly records: MeasurementRecordsService,
    private readonly consent: HealthConsentService,
  ) {}

  @ApiOperation({ summary: 'Own measures and consent' })
  @ApiResponse({ status: 200, standardSchema: measurementsResponse })
  @StudentRoute()
  @Get('measurements')
  @Header('cache-control', 'no-store')
  list(@CurrentStudent() student: StudentPrincipal) {
    return this.records.list(own(student));
  }

  @ApiOperation({ summary: 'Consent to the use of health data' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: '`legal_outdated`.' })
  @StudentRoute()
  @Put('health-consent')
  @HttpCode(204)
  accept(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: consentSchema }) body: ConsentDto,
  ) {
    return this.consent.accept(student, body.version);
  }

  @ApiOperation({ summary: 'Withdraw the consent and erase the measures' })
  @ApiNoContentResponse()
  @StudentAccountRoute()
  @Delete('health-consent')
  @HttpCode(204)
  withdraw(@CurrentStudent() student: StudentPrincipal) {
    return this.consent.withdraw(student);
  }

  @ApiOperation({ summary: 'Record own measures' })
  @record(201)
  @ApiConflictResponse({ description: '`health_consent_missing`.' })
  @StudentRoute()
  @Post('measurements')
  create(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: measurementSchema }) body: MeasurementDto,
  ) {
    return this.records.create(own(student), body);
  }

  @ApiOperation({ summary: 'Change an own record' })
  @record()
  @ApiForbiddenResponse({ description: '`measurement_of_coach`.' })
  @StudentRoute()
  @Put('measurements/:id')
  update(
    @CurrentStudent() student: StudentPrincipal,
    @id() recordId: string,
    @Body({ schema: measurementSchema }) body: MeasurementDto,
  ) {
    return this.records.update(own(student), recordId, body);
  }

  @ApiOperation({ summary: 'Delete an own record' })
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ description: '`measurement_of_coach`.' })
  @StudentRoute()
  @Delete('measurements/:id')
  @HttpCode(204)
  remove(@CurrentStudent() student: StudentPrincipal, @id() recordId: string) {
    return this.records.remove(own(student), recordId);
  }
}
