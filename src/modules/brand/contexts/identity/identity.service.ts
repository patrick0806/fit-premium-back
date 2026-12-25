import { Injectable, NotFoundException } from '@nestjs/common';
import {
  toBrandIdentity,
  type BrandIdentity,
} from '@shared/brand/brandIdentity';
import { BrandsRepository } from '@shared/repository';

/** The contract the student area will reuse. It does not depend on the page. */
@Injectable()
export class BrandIdentityService {
  constructor(private readonly brandsRepository: BrandsRepository) {}

  async execute(organizationId: string): Promise<BrandIdentity> {
    const records =
      await this.brandsRepository.findByOrganizationId(organizationId);
    if (!records) {
      throw new NotFoundException('Organization not found');
    }
    return toBrandIdentity(records.brand, records.organizationName);
  }
}
