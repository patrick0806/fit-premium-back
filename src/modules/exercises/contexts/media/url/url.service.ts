import { Injectable } from '@nestjs/common';
import { mediaNotFound } from '@shared/exercises/errors';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { ExerciseMediaRepository } from '@shared/repository';

@Injectable()
export class MediaUrlService {
  constructor(
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(organizationId: string, mediaId: string) {
    const media = await this.mediaRepository.findVisible(
      organizationId,
      mediaId,
    );
    if (!media) throw mediaNotFound();
    return this.signer.sign(media);
  }
}
