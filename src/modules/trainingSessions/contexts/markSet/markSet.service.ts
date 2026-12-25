import { Injectable } from '@nestjs/common';
import { ExerciseTarget } from '@config/database/schema';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { repsNotUsed } from '@shared/training/sessionErrors';
import { openSet, type SetAddress } from '../openSet';
import type { MarkSetDto } from './markSet.schema';

@Injectable()
export class MarkSetService {
  constructor(private readonly sessions: TrainingSessionsRepository) {}

  async execute(
    { organizationId, id }: StudentPrincipal,
    address: SetAddress,
    { loadKg, reps }: MarkSetDto,
  ): Promise<void> {
    await this.sessions.transaction(organizationId, async (writer) => {
      const exercise = await openSet(writer, id, address);
      if (reps !== null && exercise.target === ExerciseTarget.DURATION) {
        throw repsNotUsed();
      }
      await writer.saveSet({
        sessionExerciseId: exercise.id,
        setNumber: address.setNumber,
        loadKg,
        reps,
      });
    });
  }
}
