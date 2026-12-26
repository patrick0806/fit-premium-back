import { Module } from '@nestjs/common';
import { BrandsRepository, PlansRepository } from '@shared/repository';
import { PublicImageService } from './contexts/image/image.service';
import { PublicPageService } from './contexts/page/page.service';
import { PublicPlansService } from './contexts/plans/plans.service';
import { PublicStudentAccessService } from './contexts/studentAccess/studentAccess.service';
import { PublicController } from './contexts/public.controller';

/** Anonymous, read only. */
@Module({
  controllers: [PublicController],
  providers: [
    BrandsRepository,
    PlansRepository,
    PublicPageService,
    PublicImageService,
    PublicStudentAccessService,
    PublicPlansService,
  ],
})
export class PublicPagesModule {}
