import { Injectable, NotFoundException } from '@nestjs/common';
import { toBrandIdentity } from '@shared/brand/brandIdentity';
import { BrandsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';

/** The brand shown on the access address of an organization. */
@Injectable()
export class PublicStudentAccessService {
  constructor(
    private readonly studentAccess: StudentAccessService,
    private readonly brandsRepository: BrandsRepository,
  ) {}

  /** Unknown and blocked answer the same. No identifier leaves here. */
  async execute(code: string) {
    const organization = await this.studentAccess.findOpen(code);
    const records =
      organization &&
      (await this.brandsRepository.findByOrganizationId(organization.id));
    if (!records) {
      throw new NotFoundException('Access unavailable');
    }
    return toBrandIdentity(records.brand, records.organizationName);
  }
}
