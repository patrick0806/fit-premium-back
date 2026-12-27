import { Module } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { OrganizationPolicy } from '@shared/polices';
import {
  ExerciseMediaRepository,
  StudentsRepository,
  SubscriptionsRepository,
  TrainingFrequencyRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import { CompleteSessionService } from './contexts/complete/complete.service';
import { CurrentSessionService } from './contexts/current/current.service';
import { OwnFrequencyController } from './contexts/frequency/frequency.controller';
import { OwnFrequencyService } from './contexts/frequency/frequency.service';
import { SessionDetailService } from './contexts/detail/detail.service';
import { SessionFeedbackService } from './contexts/feedback/feedback.service';
import { SessionHistoryService } from './contexts/history/history.service';
import { MarkSetService } from './contexts/markSet/markSet.service';
import { MonthlyFrequencyService } from './contexts/monthlyFrequency.service';
import { ProgressController } from './contexts/progress/progress.controller';
import { ProgressService } from './contexts/progress/progress.service';
import { StudentProgressController } from './contexts/studentProgress/studentProgress.controller';
import { StudentProgressService } from './contexts/studentProgress/studentProgress.service';
import { SessionMediaService } from './contexts/media/media.service';
import { StudentSessionsController } from './contexts/sessions.controller';
import { StartSessionService } from './contexts/start/start.service';
import { StudentSessionDetailService } from './contexts/studentDetail/studentDetail.service';
import { StudentFrequencyController } from './contexts/studentFrequency/studentFrequency.controller';
import { StudentFrequencyService } from './contexts/studentFrequency/studentFrequency.service';
import { StudentSessionHistoryService } from './contexts/studentHistory/studentHistory.service';
import { OrganizationSessionsController } from './contexts/studentSessions.controller';
import { UnmarkSetService } from './contexts/unmarkSet/unmarkSet.service';

/** Its controllers carry the whole path: they sit under two different areas. */
@Module({
  controllers: [
    StudentSessionsController,
    OrganizationSessionsController,
    OwnFrequencyController,
    StudentFrequencyController,
    ProgressController,
    StudentProgressController,
  ],
  providers: [
    TrainingSessionsRepository,
    TrainingFrequencyRepository,
    ExerciseMediaRepository,
    StudentsRepository,
    SubscriptionsRepository,
    MediaSigner,
    OrganizationPolicy,
    StartSessionService,
    CurrentSessionService,
    SessionHistoryService,
    SessionDetailService,
    MarkSetService,
    UnmarkSetService,
    CompleteSessionService,
    SessionFeedbackService,
    SessionMediaService,
    StudentSessionHistoryService,
    StudentSessionDetailService,
    MonthlyFrequencyService,
    OwnFrequencyService,
    StudentFrequencyService,
    ProgressService,
    StudentProgressService,
  ],
})
export class TrainingSessionsModule {}
