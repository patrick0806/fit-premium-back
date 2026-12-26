import { Module } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import { ImageProcessor } from '@shared/media/imageProcessor';
import { PlatformAdminPolicy } from '@shared/polices/platformAdmin.policy';
import {
  AdminOrganizationsRepository,
  AdminPlansRepository,
  CatalogExercisesRepository,
  ExerciseMediaRepository,
  PlansRepository,
  PlatformAuditRepository,
  UsersRepository,
} from '@shared/repository';
import { AdminMeController } from './contexts/auth/me/me.controller';
import { AdminRefreshController } from './contexts/auth/refresh/refresh.controller';
import { AdminRefreshService } from './contexts/auth/refresh/refresh.service';
import { AdminSetupController } from './contexts/auth/setup/setup.controller';
import { AdminSetupService } from './contexts/auth/setup/setup.service';
import { AdminSignInController } from './contexts/auth/signIn/signIn.controller';
import { AdminSignInService } from './contexts/auth/signIn/signIn.service';
import { AdminSignOutController } from './contexts/auth/signOut/signOut.controller';
import { CreateCatalogExerciseService } from './contexts/exercises/create/create.service';
import { DeleteCatalogExerciseService } from './contexts/exercises/delete/delete.service';
import { AdminExercisesController } from './contexts/exercises/exercises.controller';
import { GetCatalogExerciseService } from './contexts/exercises/get/get.service';
import { ImportCatalogService } from './contexts/exercises/import/import.service';
import { ListCatalogService } from './contexts/exercises/list/list.service';
import { AdminExerciseMediaController } from './contexts/exercises/media/media.controller';
import { CatalogMediaService } from './contexts/exercises/media/media.service';
import { UpdateCatalogExerciseService } from './contexts/exercises/update/update.service';
import { HistoryService } from './contexts/history/history.service';
import { OrganizationDetailService } from './contexts/organizations/detail/detail.service';
import { ListOrganizationsService } from './contexts/organizations/list/list.service';
import { AdminOrganizationsController } from './contexts/organizations/organizations.controller';
import { OverviewController } from './contexts/overview/overview.controller';
import { OverviewService } from './contexts/overview/overview.service';
import { AdminPlansController } from './contexts/plans/plans.controller';
import { UpdateCatalogService } from './contexts/plans/update/update.service';

/** The platform's own area: it works across organizations. */
@Module({
  controllers: [
    AdminSignInController,
    AdminRefreshController,
    AdminSignOutController,
    AdminMeController,
    AdminSetupController,
    OverviewController,
    AdminOrganizationsController,
    AdminPlansController,
    AdminExerciseMediaController,
    AdminExercisesController,
  ],
  providers: [
    UsersRepository,
    PlatformAuditRepository,
    AdminOrganizationsRepository,
    AdminPlansRepository,
    PlansRepository,
    PlatformAdminPolicy,
    OverviewService,
    ListOrganizationsService,
    OrganizationDetailService,
    UpdateCatalogService,
    HistoryService,
    AdminSignInService,
    AdminRefreshService,
    AdminSetupService,
    CatalogExercisesRepository,
    ExerciseMediaRepository,
    ImageProcessor,
    MediaSigner,
    MediaStorageService,
    ListCatalogService,
    GetCatalogExerciseService,
    CreateCatalogExerciseService,
    UpdateCatalogExerciseService,
    DeleteCatalogExerciseService,
    ImportCatalogService,
    CatalogMediaService,
  ],
})
export class PlatformAdminModule {}
