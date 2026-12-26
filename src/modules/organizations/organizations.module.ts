import { Module } from '@nestjs/common';
import { OrganizationsRepository } from '@shared/repository';
import { OrganizationPolicy } from '@shared/polices';
import { CurrentOrganizationController } from './contexts/current/current.controller';
import { AcknowledgeStudentAddressService } from './contexts/acknowledgeAddress/acknowledge.service';
import { CurrentOrganizationService } from './contexts/current/current.service';

@Module({
  controllers: [CurrentOrganizationController],
  providers: [OrganizationsRepository, CurrentOrganizationService, AcknowledgeStudentAddressService, OrganizationPolicy],
})
export class OrganizationsModule {}
