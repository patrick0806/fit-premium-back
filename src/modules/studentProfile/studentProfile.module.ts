import { Module } from '@nestjs/common';
import {
  OrganizationsRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { StudentContactService } from './contexts/contact/contact.service';
import { StudentProfileService } from './contexts/me/me.service';
import { StudentProfileController } from './contexts/profile.controller';

/** What the signed-in student reads and changes of themselves. */
@Module({
  controllers: [StudentProfileController],
  providers: [
    OrganizationsRepository,
    StudentsRepository,
    SubscriptionsRepository,
    StudentContactService,
    StudentProfileService,
  ],
})
export class StudentProfileModule {}
