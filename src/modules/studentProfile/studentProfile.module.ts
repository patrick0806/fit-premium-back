import { BrandLogo } from '@shared/mail/brandLogo';
import { Module } from '@nestjs/common';
import { StudentMailer } from '@shared/mail/student.mailer';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import {
  AnamnesesRepository,
  BrandsRepository,
  DataDeletionRepository,
  LegalAcceptancesRepository,
  OrganizationsRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import { StudentContactService } from './contexts/contact/contact.service';
import { ChangeStudentPasswordService } from './contexts/password/password.service';
import { StudentProfileService } from './contexts/me/me.service';
import { StudentProfileController } from './contexts/profile.controller';

/** What the signed-in student reads and changes of themselves. */
@Module({
  controllers: [StudentProfileController],
  providers: [
    BrandLogo,
    AnamnesesRepository,
    OrganizationsRepository,
    StudentsRepository,
    SubscriptionsRepository,
    BrandsRepository,
    DataDeletionRepository,
    LegalAcceptancesRepository,
    LegalAcceptanceService,
    StudentAreaService,
    StudentMailer,
    StudentContactService,
    StudentProfileService,
    ChangeStudentPasswordService,
  ],
})
export class StudentProfileModule {}
