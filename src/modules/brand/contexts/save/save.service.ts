import { Injectable, NotFoundException } from '@nestjs/common';
import { imageNotFound, pageRequirementsMissing } from '@shared/brand/errors';
import {
  missingRequirements,
  referencedImageIds,
} from '@shared/brand/pageRules';
import { BrandsRepository } from '@shared/repository';
import { toPageView, type PageViewDto } from '../pageView';
import type { SaveBrandDto } from './save.schema';

@Injectable()
export class SaveBrandService {
  constructor(private readonly brandsRepository: BrandsRepository) {}

  /** While published it changes what is on the air, so it must stay complete. */
  execute(organizationId: string, input: SaveBrandDto): Promise<PageViewDto> {
    return this.brandsRepository.withBrandLock(
      organizationId,
      async (locked) => {
        if (!locked) {
          throw new NotFoundException('Organization not found');
        }
        const { brand, content, template } = input;
        const ids = referencedImageIds(brand.logoImageId, content);
        const found = await locked.existingImages(ids);
        if (found.length !== ids.length) {
          throw imageNotFound();
        }
        if (locked.page.publishedAt) {
          const missing = missingRequirements({
            ...brand,
            slug: locked.page.slug,
            content,
          });
          if (missing.length) {
            throw pageRequirementsMissing(missing);
          }
        }
        return toPageView({
          organizationName: locked.organizationName,
          // Optional in the inferred type only because `strictNullChecks` is off.
          brand: await locked.saveBrand({
            ...brand,
            name: brand.name,
            logoImageId: brand.logoImageId ?? null,
            primaryColor: brand.primaryColor,
            secondaryColor: brand.secondaryColor,
          }),
          page: await locked.savePage({ template, content }),
        });
      },
    );
  }
}
