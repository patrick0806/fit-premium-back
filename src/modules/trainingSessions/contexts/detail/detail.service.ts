import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { sessionNotFound } from '@shared/training/sessionErrors';
import { toSessionDetail } from '../sessionView';

@Injectable()
export class SessionDetailService {
  constructor(
    private readonly sessions: TrainingSessionsRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute({ organizationId, id }: StudentPrincipal, sessionId: string) {
    const session = await this.sessions.findById(organizationId, id, sessionId);
    if (!session) throw sessionNotFound();
    return toSessionDetail(
      session,
      await this.signer.previews(session.media),
    );
  }
}
