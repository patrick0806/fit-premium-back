import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { TrainingPlansRepository } from '@shared/repository';
import { templateNotFound } from '@shared/training/errors';
import { toPlanView } from '../../planView';

@Injectable()
export class GetTemplateService {
  constructor(
    private readonly plansRepository: TrainingPlansRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(organizationId: string, templateId: string) {
    const template = await this.plansRepository.findTemplate(
      organizationId,
      templateId,
    );
    if (!template) throw templateNotFound();
    return toPlanView(
      template,
      await this.signer.previews(template.media),
    );
  }
}
