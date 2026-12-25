import { Module } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { OrganizationPolicy } from '@shared/polices';
import {
  ExerciseMediaRepository,
  StudentsRepository,
  SubscriptionsRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import { CompleteSessionService } from './contexts/complete/complete.service';
import { CurrentSessionService } from './contexts/current/current.service';
import { SessionDetailService } from './contexts/detail/detail.service';
import { SessionHistoryService } from './contexts/history/history.service';
import { MarkSetService } from './contexts/markSet/markSet.service';
import { SessionMediaService } from './contexts/media/media.service';
import { StudentSessionsController } from './contexts/sessions.controller';
import { StartSessionService } from './contexts/start/start.service';
import { StudentSessionDetailService } from './contexts/studentDetail/studentDetail.service';
import { StudentSessionHistoryService } from './contexts/studentHistory/studentHistory.service';
import { OrganizationSessionsController } from './contexts/studentSessions.controller';
import { UnmarkSetService } from './contexts/unmarkSet/unmarkSet.service';

/** Its controllers carry the whole path: they sit under two different areas. */
@Module({
  controllers: [StudentSessionsController, OrganizationSessionsController],
  providers: [
    TrainingSessionsRepository,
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
    SessionMediaService,
    StudentSessionHistoryService,
    StudentSessionDetailService,
  ],
})
export class TrainingSessionsModule {}
