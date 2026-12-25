import { exerciseNotFound, exerciseReadOnly } from '@shared/exercises/errors';
import type { ExercisesRepository } from '@shared/repository';

/** Why a write found nothing of the organization: a catalog one, or none. */
export async function refuseWrite(
  repository: ExercisesRepository,
  organizationId: string,
  exerciseId: string,
): Promise<never> {
  const visible = await repository.findVisible(organizationId, exerciseId);
  throw visible?.organizationId === null
    ? exerciseReadOnly()
    : exerciseNotFound();
}
