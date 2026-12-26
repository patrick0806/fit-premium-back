import { Injectable } from '@nestjs/common';
import {
  OrganizationsRepository,
  StudentsRepository,
} from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import { studentNotFound } from '@shared/subscriptions/errors';
import type { StudentProfileDto } from '../profile.schema';

@Injectable()
export class StudentProfileService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly legal: LegalAcceptanceService,
  ) {}

  /** Field by field: the note of the personal and the password never leave. */
  async execute({
    id,
    organizationId,
  }: StudentPrincipal): Promise<StudentProfileDto> {
    const [student, organization] = await Promise.all([
      this.studentsRepository.findById(organizationId, id),
      this.organizationsRepository.findById(organizationId),
    ]);
    if (!student || !organization) {
      throw studentNotFound();
    }
    return {
      name: student.name,
      email: student.email,
      phoneNumber: student.phoneNumber,
      accessCode: organization.studentAccessCode,
      pendingDocuments: await this.legal.pending({ studentId: id }),
    };
  }

  async rename({ id, organizationId }: StudentPrincipal, name: string) {
    await this.studentsRepository.update(organizationId, id, { name });
  }
}
