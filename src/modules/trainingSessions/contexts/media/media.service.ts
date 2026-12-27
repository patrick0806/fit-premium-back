import { Injectable } from '@nestjs/common';
import { TrainingSessionStatus } from '@config/database/schema';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import {
  ExerciseMediaRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import {
  sessionMediaNotFound,
  sessionNotFound,
} from '@shared/training/sessionErrors';

@Injectable()
export class SessionMediaService {
  constructor(
    private readonly sessions: TrainingSessionsRepository,
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(
    { organizationId, id }: StudentPrincipal,
    sessionId: string,
    exerciseId: string,
  ) {
    const found = await this.sessions.findExerciseMedia(
      organizationId,
      id,
      sessionId,
      exerciseId,
    );
    if (!found) throw sessionNotFound();
    if (found.status !== TrainingSessionStatus.IN_PROGRESS || !found.mediaId) {
      throw sessionMediaNotFound();
    }
    const media = await this.mediaRepository.findVisible(
      organizationId,
      found.mediaId,
    );
    if (!media) throw sessionMediaNotFound();
    const { kind, animation, url, expiresAt } =
      await this.signer.sign(media);
    return { kind, animation, url, expiresAt };
  }
}
