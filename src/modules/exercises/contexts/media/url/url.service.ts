import { Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import type { ExerciseMedia } from '@config/database/schema';
import { mediaNotFound } from '@shared/exercises/errors';
import { mediaKey } from '@shared/exercises/media';
import { ExerciseMediaRepository } from '@shared/repository';

const LIFETIME_MS = 60 * 60 * 1000;

@Injectable()
export class MediaUrlService {
  constructor(
    private readonly mediaRepository: ExerciseMediaRepository,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  async execute(organizationId: string, mediaId: string) {
    const media = await this.mediaRepository.findVisible(
      organizationId,
      mediaId,
    );
    if (!media) throw mediaNotFound();
    return this.sign(media);
  }

  /** The caller must have checked that the organization can see the media. */
  async sign(media: ExerciseMedia, now: Date = new Date()) {
    const url = await this.disk.signedUrl(mediaKey(media), {
      expiresIn: LIFETIME_MS,
      disposition: 'inline',
    });
    return {
      id: media.id,
      kind: media.kind,
      url,
      expiresAt: new Date(now.getTime() + LIFETIME_MS).toISOString(),
    };
  }
}
