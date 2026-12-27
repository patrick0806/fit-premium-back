import { Injectable } from '@nestjs/common';
import {
  AnamnesesRepository,
  BrandsRepository,
  DataDeletionRepository,
  OrganizationsRepository,
  StudentsRepository,
} from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import type { PageContent } from '@shared/brand/pageContent.schema';
import { studentNotFound } from '@shared/students/errors';
import type { StudentProfileDto } from '../profile.schema';

@Injectable()
export class StudentProfileService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly legal: LegalAcceptanceService,
    private readonly anamneses: AnamnesesRepository,
    private readonly brands: BrandsRepository,
    private readonly deletions: DataDeletionRepository,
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
      coachWhatsapp: await this.coachWhatsapp(organizationId),
      closingOn:
        (await this.deletions.scheduledFor(organizationId))?.toISOString() ??
        null,
      anamnesisPending: (await this.anamneses.list(organizationId, id)).some(
        (row) => !row.answeredAt,
      ),
    };
  }

  /** The number the personal chose to publish on the brand page. */
  private async coachWhatsapp(organizationId: string): Promise<string | null> {
    const records = await this.brands.findByOrganizationId(organizationId);
    const content = records?.page?.content as Partial<PageContent> | undefined;
    return content?.contact?.whatsapp || null;
  }

  async rename({ id, organizationId }: StudentPrincipal, name: string) {
    await this.studentsRepository.update(organizationId, id, { name });
  }
}
