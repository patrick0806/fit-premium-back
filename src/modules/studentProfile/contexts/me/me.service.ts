import { Injectable } from '@nestjs/common';
import {
  AnamnesesRepository,
  OrganizationsRepository,
  StudentsRepository,
} from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import { studentNotFound } from '@shared/students/errors';
import type { StudentProfileDto } from '../profile.schema';

@Injectable()
export class StudentProfileService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly legal: LegalAcceptanceService,
    private readonly anamneses: AnamnesesRepository,
  ) {}

  /** Field by field: the note of the personal and the password never leave. */
  async execute({
    id,
    organizationId,
    anamnesisOnly,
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
      slug: organization.slug,
      pendingDocuments: await this.legal.pending({ studentId: id }),
      anamnesisOnly,
      anamnesisPending: (await this.anamneses.list(organizationId, id)).some(
        (row) => !row.answeredAt,
      ),
    };
  }

  async rename({ id, organizationId }: StudentPrincipal, name: string) {
    await this.studentsRepository.update(organizationId, id, { name });
  }
}
