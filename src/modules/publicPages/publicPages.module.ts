import { Module } from '@nestjs/common';
import { BrandsRepository } from '@shared/repository';
import { PublicImageService } from './contexts/image/image.service';
import { PublicPageService } from './contexts/page/page.service';
import { PublicController } from './contexts/public.controller';

/** Anonymous, read only. */
@Module({
  controllers: [PublicController],
  providers: [BrandsRepository, PublicPageService, PublicImageService],
})
export class PublicPagesModule {}
