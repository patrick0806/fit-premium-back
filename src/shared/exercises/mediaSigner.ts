import { Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import type { ExerciseMedia } from '@config/database/schema';
import { mediaKey } from './media';

const LIFETIME_MS = 60 * 60 * 1000;

/** Temporary addresses of the private files. */
@Injectable()
export class MediaSigner {
  constructor(@InjectDisk('files') private readonly disk: StorageDisk) {}

  /** The caller must have checked that the person can see the media. */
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
