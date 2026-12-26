import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { TrainingSessionStatus } from '@config/database/schema';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  lastSetPending,
  sessionClosed,
  sessionNotFound,
} from '@shared/training/sessionErrors';
import { toSessionDetail } from '../sessionView';

@Injectable()
export class CompleteSessionService {
  constructor(
    private readonly sessions: TrainingSessionsRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute({ organizationId, id }: StudentPrincipal, sessionId: string) {
    await this.sessions.transaction(organizationId, async (writer) => {
      const session = await writer.lockSession(id, sessionId);
      if (!session) throw sessionNotFound();
      // Asked twice: the same result.
      if (session.status === TrainingSessionStatus.COMPLETED) return;
      if (session.status !== TrainingSessionStatus.IN_PROGRESS) {
        throw sessionClosed();
      }
      const last = (await writer.exercisesOf(sessionId)).at(-1);
      if (!last || !(await writer.hasSet(last.id, last.sets))) {
        throw lastSetPending();
      }
      await writer.close(
        sessionId,
        TrainingSessionStatus.COMPLETED,
        new Date(),
      );
    });
    const session = await this.sessions.findById(organizationId, id, sessionId);
    if (!session) throw sessionNotFound();
    return toSessionDetail(
      session,
      await this.signer.previews(session.media),
    );
  }
}
