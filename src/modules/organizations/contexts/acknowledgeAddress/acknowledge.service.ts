import { Injectable } from '@nestjs/common';
import { OrganizationsRepository } from '@shared/repository';

@Injectable()
export class AcknowledgeStudentAddressService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
  ) {}

  /** Repeating changes nothing. */
  execute(organizationId: string): Promise<void> {
    return this.organizationsRepository.clearStudentAddressNotice(
      organizationId,
    );
  }
}
