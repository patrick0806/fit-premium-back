import { Module } from '@nestjs/common';
import { OrganizationPolicy } from '@shared/polices';
import {
  MeasurementsRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { CoachMeasurementsController } from './contexts/coachMeasurements.controller';
import { HealthConsentService } from './contexts/consent/consent.service';
import { MeasurementRecordsService } from './contexts/records/records.service';
import { OwnMeasurementsController } from './contexts/studentMeasurements.controller';

/** Its controllers carry the whole path: they sit under two different areas. */
@Module({
  controllers: [OwnMeasurementsController, CoachMeasurementsController],
  providers: [
    MeasurementsRepository,
    StudentsRepository,
    SubscriptionsRepository,
    OrganizationPolicy,
    MeasurementRecordsService,
    HealthConsentService,
  ],
})
export class MeasurementsModule {}
