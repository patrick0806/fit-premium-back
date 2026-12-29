import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toBrandIdentity } from '@shared/brand/brandIdentity';
import { imageKey } from '@shared/brand/imageKey';
import { BrandsRepository, OrganizationsRepository } from '@shared/repository';
import { studentAccessAddress } from './accessAddress';

export interface StudentArea {
  brandName: string;
  /** Storage key of the logo, when the personal has one. */
  logoKey: string | null;
  /** Under the address of the organization, published page or not. */
  address: string;
  /** Address of a page of the area that receives a single-use token. */
  link(page: 'convite' | 'redefinir-senha', token: string): string;
}

/** How the students of an organization know it: brand name and address. */
@Injectable()
export class StudentAreaService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly brandsRepository: BrandsRepository,
    private readonly config: ConfigService,
  ) {}

  async of(organizationId: string): Promise<StudentArea> {
    const [organization, records] = await Promise.all([
      this.organizationsRepository.findById(organizationId),
      this.brandsRepository.findByOrganizationId(organizationId),
    ]);
    if (!organization || !records) {
      throw new NotFoundException('Organization not found');
    }
    const address = studentAccessAddress(
      this.config.getOrThrow<string>('APP_URL'),
      organization.slug,
    );
    const brand = toBrandIdentity(records.brand, records.organizationName);
    return {
      brandName: brand.name,
      logoKey: brand.logoImageId && imageKey(organizationId, brand.logoImageId),
      address,
      link: (page, token) => `${address}/${page}?token=${token}`,
    };
  }
}
