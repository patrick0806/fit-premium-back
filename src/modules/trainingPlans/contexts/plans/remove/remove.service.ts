import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import { planNotFound } from '@shared/training/errors';

@Injectable()
export class RemovePlanService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  execute(organizationId: string, studentId: string) {
    return this.plansRepository.transaction(organizationId, async (writer) => {
      if (!(await writer.lockStudent(studentId))) throw studentNotFound();
      const current = await writer.findStudentPlan(studentId);
      if (!current) throw planNotFound();
      await writer.remove(current.id);
      // From now on no session is expected.
      await writer.recordFrequency(studentId, null);
    });
  }
}
