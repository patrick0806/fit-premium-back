import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import {
  TrainingPlansRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { suggestWorkout } from '@shared/training/suggestWorkout';
import { workoutsOf } from '../../planView';
import type { OwnPlanResponse } from './plan.schema';

@Injectable()
export class ViewOwnPlanService {
  constructor(
    private readonly plansRepository: TrainingPlansRepository,
    private readonly sessionsRepository: TrainingSessionsRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(student: StudentPrincipal): Promise<OwnPlanResponse> {
    const found = await this.plansRepository.findStudentPlan(
      student.organizationId,
      student.id,
    );
    if (!found?.plan) return { plan: null };
    const suggested = suggestWorkout(
      found.plan,
      await this.sessionsRepository.findLastCompleted(
        student.organizationId,
        student.id,
      ),
    );
    if (!suggested) return { plan: null };
    return {
      plan: {
        name: found.plan.name,
        weeklyFrequency: found.weeklyFrequency,
        workouts: workoutsOf(
          found.plan,
          await this.signer.previews(found.plan.media),
        ),
        suggestedWorkoutId: suggested,
      },
    };
  }
}
