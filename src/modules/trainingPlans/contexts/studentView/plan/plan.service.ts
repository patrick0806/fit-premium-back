import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { workoutsOf } from '../../planView';
import type { OwnPlanResponse } from './plan.schema';

@Injectable()
export class ViewOwnPlanService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  async execute(student: StudentPrincipal): Promise<OwnPlanResponse> {
    const found = await this.plansRepository.findStudentPlan(
      student.organizationId,
      student.id,
    );
    if (!found?.plan) return { plan: null };
    return {
      plan: {
        name: found.plan.name,
        weeklyFrequency: found.weeklyFrequency,
        workouts: workoutsOf(found.plan),
      },
    };
  }
}
