import { Injectable } from '@nestjs/common';
import { toBrandIdentity } from '@shared/brand/brandIdentity';
import { pageNotFound } from '@shared/brand/errors';
import { pageContentSchema } from '@shared/brand/pageContent.schema';
import { isValidSlug } from '@shared/brand/slug';
import { BrandsRepository } from '@shared/repository';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import type { PublicPageDto } from './page.schema';

@Injectable()
export class PublicPageService {
  constructor(
    private readonly brandsRepository: BrandsRepository,
    private readonly access: SubscriptionAccessService,
  ) {}

  /** Built field by field: no identifier of the organization leaves here. */
  async execute(slug: string): Promise<PublicPageDto> {
    const found = isValidSlug(slug)
      ? await this.brandsRepository.findPublishedBySlug(slug)
      : null;
    if (
      !found ||
      (await this.access.isOrganizationBlocked(found.page.organizationId))
    ) {
      throw pageNotFound();
    }
    return {
      brand: toBrandIdentity(found.brand, found.brand.name),
      template: found.page.template,
      content: pageContentSchema.parse(found.page.content),
    };
  }
}
