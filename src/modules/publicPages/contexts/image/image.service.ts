import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { pageNotFound } from '@shared/brand/errors';
import { imageKey } from '@shared/brand/imageKey';
import { BrandsRepository } from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

@Injectable()
export class PublicImageService {
  constructor(
    private readonly brandsRepository: BrandsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  /**
   * Key of the file. Whoever has the id may open it, also before publishing,
   * because the preview uses `<img>`, which sends no token.
   */
  async execute(imageId: string): Promise<string> {
    const image = z.uuid().safeParse(imageId).success
      ? await this.brandsRepository.findImage(imageId)
      : null;
    if (
      !image ||
      (await this.access.isOrganizationBlocked(image.organizationId))
    ) {
      throw pageNotFound();
    }
    return imageKey(image.organizationId, image.id);
  }
}
