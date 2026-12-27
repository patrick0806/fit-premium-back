import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataDeletionRepository, OrganizationsRepository } from '@shared/repository';
import { studentAccessAddress } from '@shared/students/accessAddress';
import type { CurrentOrganizationResponseDto } from './current.schema';

@Injectable()
export class CurrentOrganizationService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly config: ConfigService,
    private readonly deletions: DataDeletionRepository,
  ) {}

  async execute(organizationId: string): Promise<CurrentOrganizationResponseDto> {
    const organization = await this.organizationsRepository.findById(organizationId);
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    return {
      id: organization.id,
      name: organization.name,
      cnpj: organization.cnpj,
      studentAccessAddress: studentAccessAddress(
        this.config.getOrThrow<string>('APP_URL'),
        organization.slug,
      ),
      studentAddressChangedAt:
        organization.studentAddressChangedAt?.toISOString() ?? null,
      deletionScheduledFor:
        (await this.deletions.scheduledFor(organizationId))?.toISOString() ??
        null,
    };
  }
}
