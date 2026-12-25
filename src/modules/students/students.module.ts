import { Module } from '@nestjs/common';
import {
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { ActivateStudentService } from './contexts/activate/activate.service';
import { ReactivateStudentService } from './contexts/reactivate/reactivate.service';
import { RegisterStudentService } from './contexts/register/register.service';
import { SuspendStudentService } from './contexts/suspend/suspend.service';

const services = [
  RegisterStudentService,
  ActivateStudentService,
  SuspendStudentService,
  ReactivateStudentService,
];

/** Seat operations, without routes until the students change. */
@Module({
  providers: [StudentsRepository, SubscriptionsRepository, ...services],
  exports: services,
})
export class StudentsModule {}
