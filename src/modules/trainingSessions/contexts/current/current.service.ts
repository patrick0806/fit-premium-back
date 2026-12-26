import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { toSessionDetail } from '../sessionView';

@Injectable()
export class CurrentSessionService {
  constructor(
    private readonly sessions: TrainingSessionsRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute({ organizationId, id }: StudentPrincipal) {
    const session = await this.sessions.findCurrent(organizationId, id);
    return {
      session: session
        ? toSessionDetail(session, await this.signer.previews(session.media))
        : null,
    };
  }
}
