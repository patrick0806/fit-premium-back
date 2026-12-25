import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import type { UpdateTemplateDto } from '@shared/training/content.schema';
import { planChanged, templateNotFound } from '@shared/training/errors';
import { resolveContent } from '../../resolveContent';

/** Plans already copied from the template are not reached. */
@Injectable()
export class UpdateTemplateService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  execute(organizationId: string, templateId: string, data: UpdateTemplateDto) {
    return this.plansRepository.transaction(organizationId, async (writer) => {
      const current = await writer.lockTemplate(templateId, 'update');
      if (!current) throw templateNotFound();
      if (current.revision !== data.revision) throw planChanged();
      await writer.save(current.id, await resolveContent(writer, data, current));
    });
  }
}
