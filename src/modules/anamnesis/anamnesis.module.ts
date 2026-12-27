import { Module } from '@nestjs/common';
import { OrganizationPolicy } from '@shared/polices';
import {
  AnamnesesRepository,
  BrandsRepository,
  OrganizationsRepository,
  StudentLinksRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';
import { AnswerAnamnesisService } from './contexts/answer/answer.service';
import { CoachAnamnesisController } from './contexts/coachAnamnesis.controller';
import { ListAnamnesesService } from './contexts/list/list.service';
import { RequestAnamnesisService } from './contexts/request/request.service';
import { OwnAnamnesisController } from './contexts/studentAnamnesis.controller';

@Module({
  controllers: [CoachAnamnesisController, OwnAnamnesisController],
  providers: [
    AnamnesesRepository,
    BrandsRepository,
    OrganizationsRepository,
    StudentLinksRepository,
    StudentsRepository,
    SubscriptionsRepository,
    OrganizationPolicy,
    StudentAreaService,
    AnswerAnamnesisService,
    ListAnamnesesService,
    RequestAnamnesisService,
  ],
})
export class AnamnesisModule {}
