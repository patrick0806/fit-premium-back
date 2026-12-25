import { Injectable } from '@nestjs/common';
import { ExercisesRepository } from '@shared/repository';
import { refuseWrite } from '../refuseWrite';

/** The row goes away: future prescriptions copy, they do not point here. */
@Injectable()
export class DeleteExerciseService {
  constructor(private readonly exercisesRepository: ExercisesRepository) {}

  async execute(organizationId: string, exerciseId: string) {
    const removed = await this.exercisesRepository.deleteOwn(
      organizationId,
      exerciseId,
    );
    if (!removed) {
      await refuseWrite(this.exercisesRepository, organizationId, exerciseId);
    }
  }
}
