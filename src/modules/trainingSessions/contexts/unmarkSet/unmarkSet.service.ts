import { Injectable } from '@nestjs/common';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { openSet, type SetAddress } from '../openSet';

@Injectable()
export class UnmarkSetService {
  constructor(private readonly sessions: TrainingSessionsRepository) {}

  /** A set that was not done is left as it is. */
  async execute(
    { organizationId, id }: StudentPrincipal,
    address: SetAddress,
  ): Promise<void> {
    await this.sessions.transaction(organizationId, async (writer) => {
      const exercise = await openSet(writer, id, address);
      await writer.removeSet(exercise.id, address.setNumber);
    });
  }
}
