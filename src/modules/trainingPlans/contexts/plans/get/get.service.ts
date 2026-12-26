import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { TrainingPlansRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import { toPlanView } from '../../planView';

@Injectable()
export class GetStudentPlanService {
  constructor(
    private readonly plansRepository: TrainingPlansRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(organizationId: string, studentId: string) {
    const found = await this.plansRepository.findStudentPlan(
      organizationId,
      studentId,
    );
    if (!found) throw studentNotFound();
    return {
      weeklyFrequency: found.weeklyFrequency,
      plan: found.plan
        ? toPlanView(found.plan, await this.signer.previews(found.plan.media))
        : null,
    };
  }
}
