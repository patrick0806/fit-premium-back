import { Injectable, NotFoundException } from '@nestjs/common';
import { slugTaken } from '@shared/brand/errors';
import { BrandsRepository } from '@shared/repository';
import { isUniqueViolation } from '@shared/utils/isUniqueViolation.util';
import { toPageView, type PageViewDto } from '../pageView';

@Injectable()
export class SetSlugService {
  constructor(private readonly brandsRepository: BrandsRepository) {}

  /**
   * The unique index decides who gets a free address, also when two choose it
   * at once. The previous one stops working and is free right away.
   */
  async execute(organizationId: string, slug: string): Promise<PageViewDto> {
    try {
      return await this.brandsRepository.withBrandLock(
        organizationId,
        async (locked) => {
          if (!locked) {
            throw new NotFoundException('Organization not found');
          }
          const page =
            locked.page.slug === slug
              ? locked.page
              : await locked.savePage({ slug });
          return toPageView({ ...locked, page });
        },
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw slugTaken();
      }
      throw error;
    }
  }
}
