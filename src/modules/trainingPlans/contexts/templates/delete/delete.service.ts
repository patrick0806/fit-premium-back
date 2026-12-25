import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import { templateNotFound } from '@shared/training/errors';

@Injectable()
export class DeleteTemplateService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  async execute(organizationId: string, templateId: string) {
    const removed = await this.plansRepository.deleteTemplate(
      organizationId,
      templateId,
    );
    if (!removed) throw templateNotFound();
  }
}
