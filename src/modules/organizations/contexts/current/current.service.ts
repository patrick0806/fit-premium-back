import { Injectable, NotFoundException } from '@nestjs/common';
import { OrganizationsRepository } from '@shared/repository';
import type { CurrentOrganizationResponseDto } from './current.schema';

@Injectable()
export class CurrentOrganizationService {
  constructor(private readonly organizationsRepository: OrganizationsRepository) {}

  async execute(organizationId: string): Promise<CurrentOrganizationResponseDto> {
    const organization = await this.organizationsRepository.findById(organizationId);
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    return { id: organization.id, name: organization.name, cnpj: organization.cnpj };
  }
}
