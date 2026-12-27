import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import { studentNotFound } from '@shared/students/errors';
import { studentLimitReached } from '@shared/subscriptions/errors';
import type { UpdatePlanDto } from '@shared/training/content.schema';
import { planChanged, planNotFound } from '@shared/training/errors';
import { resolveContent } from '../../resolveContent';

@Injectable()
export class UpdatePlanService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  execute(organizationId: string, studentId: string, data: UpdatePlanDto) {
    return this.plansRepository.transaction(organizationId, async (writer) => {
      if (!(await writer.seatForPlan(studentId))) throw studentLimitReached();
      if (!(await writer.lockStudent(studentId))) throw studentNotFound();
      const current = await writer.findStudentPlan(studentId);
      if (!current) throw planNotFound();
      // Also refuses an editor of a plan that has since been replaced.
      if (current.revision !== data.revision) throw planChanged();
      await writer.save(
        current.id,
        await resolveContent(writer, data, current),
      );
      const frequency = await writer.currentFrequency(studentId);
      if (frequency !== data.weeklyFrequency) {
        await writer.recordFrequency(studentId, data.weeklyFrequency);
      }
    });
  }
}
