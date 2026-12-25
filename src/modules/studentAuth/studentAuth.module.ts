import { Module } from '@nestjs/common';
import { StudentsModule } from '@modules/students/students.module';
import {
  StudentLinksRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { StudentPasswordForgotService } from './contexts/passwordForgot/passwordForgot.service';
import { StudentPasswordResetService } from './contexts/passwordReset/passwordReset.service';
import { StudentRefreshService } from './contexts/refresh/refresh.service';
import { StudentSignInService } from './contexts/signIn/signIn.service';
import { StudentAuthController } from './contexts/studentAuth.controller';

/** Public routes of the student account. */
@Module({
  imports: [StudentsModule],
  controllers: [StudentAuthController],
  providers: [
    StudentLinksRepository,
    StudentsRepository,
    SubscriptionsRepository,
    StudentPasswordForgotService,
    StudentPasswordResetService,
    StudentRefreshService,
    StudentSignInService,
  ],
})
export class StudentAuthModule {}
