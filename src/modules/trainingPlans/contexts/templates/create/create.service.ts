import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import type { PlanContentDto } from '@shared/training/content.schema';
import { resolveContent } from '../../resolveContent';

@Injectable()
export class CreateTemplateService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  execute(organizationId: string, data: PlanContentDto) {
    return this.plansRepository.transaction(organizationId, async (writer) => {
      const rows = await resolveContent(writer, data, null);
      return { id: await writer.insert(null, rows) };
    });
  }
}
