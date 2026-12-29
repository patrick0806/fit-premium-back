import { BrandLogo } from '@shared/mail/brandLogo';
import { Module } from '@nestjs/common';
import { BrandModule } from '@modules/brand/brand.module';
import { StudentMailer } from '@shared/mail/student.mailer';
import { OrganizationPolicy } from '@shared/polices';
import {
  BrandsRepository,
  OrganizationsRepository,
  StudentLinksRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import { ActivateStudentService } from './contexts/activate/activate.service';
import { InviteInfoService } from './contexts/activate/inviteInfo.service';
import { DeleteStudentService } from './contexts/delete/delete.service';
import { GetStudentService } from './contexts/get/get.service';
import { InviteDeliveryService } from './contexts/invite/inviteDelivery.service';
import { ResendInviteService } from './contexts/invite/resend.service';
import { WhatsappInviteService } from './contexts/invite/whatsapp.service';
import { ListStudentsService } from './contexts/list/list.service';
import { SaveStudentNotesService } from './contexts/notes/notes.service';
import { ReactivateStudentService } from './contexts/reactivate/reactivate.service';
import { RegisterStudentService } from './contexts/register/register.service';
import { StudentsController } from './contexts/students.controller';
import { SuspendStudentService } from './contexts/suspend/suspend.service';
import { UpdateStudentService } from './contexts/update/update.service';

/** Administration of the students by the personal. */
@Module({
  imports: [BrandModule],
  controllers: [StudentsController],
  providers: [
    BrandLogo,
    BrandsRepository,
    OrganizationsRepository,
    StudentsRepository,
    StudentLinksRepository,
    SubscriptionsRepository,
    OrganizationPolicy,
    StudentAreaService,
    StudentMailer,
    ActivateStudentService,
    InviteInfoService,
    DeleteStudentService,
    GetStudentService,
    InviteDeliveryService,
    ListStudentsService,
    RegisterStudentService,
    ReactivateStudentService,
    ResendInviteService,
    SaveStudentNotesService,
    SuspendStudentService,
    UpdateStudentService,
    WhatsappInviteService,
  ],
  exports: [
    ActivateStudentService,
    InviteInfoService,
    StudentAreaService,
    StudentMailer,
  ],
})
export class StudentsModule {}
