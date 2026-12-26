import { Module } from '@nestjs/common';
import { PlatformAdminPolicy } from '@shared/polices/platformAdmin.policy';
import {
  AdminOrganizationsRepository,
  AdminPlansRepository,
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
  ],
})
export class PlatformAdminModule {}
