import { Injectable, NotFoundException } from '@nestjs/common';
import { pageRequirementsMissing } from '@shared/brand/errors';
import { BrandsRepository } from '@shared/repository';
import { toPageView, type PageViewDto } from '../pageView';

@Injectable()
export class PublishPageService {
  constructor(private readonly brandsRepository: BrandsRepository) {}

  /** Publishing or unpublishing again changes nothing. */
  execute(
    organizationId: string,
    published: boolean,
    now: Date = new Date(),
  ): Promise<PageViewDto> {
    return this.brandsRepository.withBrandLock(
      organizationId,
      async (locked) => {
        if (!locked) {
          throw new NotFoundException('Organization not found');
        }
        if (Boolean(locked.page.publishedAt) === published) {
          return toPageView(locked);
        }
        if (published) {
          const { missing } = toPageView(locked);
          if (missing.length) {
            throw pageRequirementsMissing(missing);
          }
        }
        const page = await locked.savePage({
          publishedAt: published ? now : null,
        });
        return toPageView({ ...locked, page });
      },
    );
  }
}
