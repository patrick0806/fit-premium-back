import { Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import type { ExerciseMedia } from '@config/database/schema';
import { mediaKey, thumbnailKey } from './media';
import type { MediaPreviews, MediaRecords } from './preview';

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
      animation: media.isAnimation,
      url,
      expiresAt: new Date(now.getTime() + LIFETIME_MS).toISOString(),
    };
  }

  /**
   * For lists: signing is computed here, with no call to the storage. The
   * caller must have checked that the person can see every one of them.
   */
  async previews(records: MediaRecords | undefined): Promise<MediaPreviews> {
    const entries = [...(records?.values() ?? [])].map(async (media) => {
      const thumbnailUrl = media.hasThumbnail
        ? await this.disk.signedUrl(thumbnailKey(media), {
            expiresIn: LIFETIME_MS,
            disposition: 'inline',
          })
        : null;
      return [media.id, { mediaKind: media.kind, thumbnailUrl }] as const;
    });
    return new Map(await Promise.all(entries));
  }
}
