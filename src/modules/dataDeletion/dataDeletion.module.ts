import { BrandLogo } from '@shared/mail/brandLogo';
import { Module } from '@nestjs/common';
import { DataDeletionMailer } from '@shared/mail/dataDeletion.mailer';
import { OrganizationPolicy } from '@shared/polices';
import {
  BrandsRepository,
  DataDeletionRepository,
  DataExportRepository,
  OrganizationsRepository,
  StudentsRepository,
  SubscriptionsRepository,
  UsersRepository,
} from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import { OrganizationDataController } from './contexts/organization/organizationData.controller';
import { OrganizationDeletionRequestService } from './contexts/organization/organizationDeletionRequest.service';
import { StudentDataController } from './contexts/student/studentData.controller';
import { StudentSelfDeletionService } from './contexts/student/studentSelfDeletion.service';
import { DueDeletionsService } from './dueDeletions.service';

/** A person leaving with their data, without anyone's help. */
@Module({
  controllers: [OrganizationDataController, StudentDataController],
  providers: [
    BrandLogo,
    BrandsRepository,
    DataDeletionRepository,
    DataExportRepository,
    OrganizationsRepository,
    StudentsRepository,
    SubscriptionsRepository,
    UsersRepository,
    OrganizationPolicy,
    StudentAreaService,
    DataDeletionMailer,
    OrganizationDeletionRequestService,
    StudentSelfDeletionService,
    DueDeletionsService,
  ],
})
export class DataDeletionModule {}
