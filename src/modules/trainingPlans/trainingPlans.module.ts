import { Module } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { OrganizationPolicy } from '@shared/polices';
import {
  ExerciseMediaRepository,
  TrainingPlansRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import { AssignPlanService } from './contexts/plans/assign/assign.service';
import { GetStudentPlanService } from './contexts/plans/get/get.service';
import { StudentPlansController } from './contexts/plans/plans.controller';
import { RemovePlanService } from './contexts/plans/remove/remove.service';
import { UpdatePlanService } from './contexts/plans/update/update.service';
import { ViewOwnMediaService } from './contexts/studentView/media/media.service';
import { ViewOwnPlanService } from './contexts/studentView/plan/plan.service';
import { StudentPlanViewController } from './contexts/studentView/studentView.controller';
import { ReadyTemplatesController } from './contexts/readyTemplates/readyTemplates.controller';
import { ReadyTemplatesService } from './contexts/readyTemplates/readyTemplates.service';
import { CreateTemplateService } from './contexts/templates/create/create.service';
import { DeleteTemplateService } from './contexts/templates/delete/delete.service';
import { GetTemplateService } from './contexts/templates/get/get.service';
import { ListTemplatesService } from './contexts/templates/list/list.service';
import { TemplatesController } from './contexts/templates/templates.controller';
import { UpdateTemplateService } from './contexts/templates/update/update.service';

/** Its controllers carry the whole path: they sit under two different areas. */
@Module({
  controllers: [
    TemplatesController,
    ReadyTemplatesController,
    StudentPlansController,
    StudentPlanViewController,
  ],
  providers: [
    TrainingPlansRepository,
    TrainingSessionsRepository,
    ExerciseMediaRepository,
    MediaSigner,
    OrganizationPolicy,
    ListTemplatesService,
    GetTemplateService,
    CreateTemplateService,
    ReadyTemplatesService,
    UpdateTemplateService,
    DeleteTemplateService,
    GetStudentPlanService,
    AssignPlanService,
    UpdatePlanService,
    RemovePlanService,
    ViewOwnPlanService,
    ViewOwnMediaService,
  ],
})
export class TrainingPlansModule {}
