import { Module } from '@nestjs/common';
import { OrganizationPolicy } from '@shared/polices';
import { BrandsRepository } from '@shared/repository';
import { BrandController } from './contexts/brand.controller';
import { CurrentBrandService } from './contexts/current/current.service';
import { BrandIdentityService } from './contexts/identity/identity.service';
import { ImageProcessor } from './contexts/images/imageProcessor';
import { UploadImageController } from './contexts/images/upload.controller';
import { UploadImageService } from './contexts/images/upload.service';
import { PublishPageService } from './contexts/publish/publish.service';
import { SaveBrandService } from './contexts/save/save.service';
import { SetSlugService } from './contexts/slug/slug.service';

@Module({
  controllers: [BrandController, UploadImageController],
  providers: [
    BrandsRepository,
    OrganizationPolicy,
    CurrentBrandService,
    SaveBrandService,
    SetSlugService,
    PublishPageService,
    ImageProcessor,
    UploadImageService,
    BrandIdentityService,
  ],
  exports: [BrandIdentityService],
})
export class BrandModule {}
