import { Injectable, NotFoundException } from '@nestjs/common';
import { BrandsRepository } from '@shared/repository';
import { toPageView, type PageViewDto } from '../pageView';

@Injectable()
export class CurrentBrandService {
  constructor(private readonly brandsRepository: BrandsRepository) {}

  async execute(organizationId: string): Promise<PageViewDto> {
    const records =
      await this.brandsRepository.findByOrganizationId(organizationId);
    if (!records) {
      throw new NotFoundException('Organization not found');
    }
    return toPageView(records);
  }
}
