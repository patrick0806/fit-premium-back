import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { mediaStorageFull } from '@shared/exercises/errors';
import { keysOf } from '@shared/exercises/mediaFiles';
import {
  MAX_ORGANIZATION_MEDIA_BYTES,
  UNUSED_MEDIA_LIFETIME_MS,
} from '@shared/exercises/media';
import { ExerciseMediaRepository } from '@shared/repository';
import type { NewMedia } from '@shared/repository/exerciseMedia.repository';

/** The space of an organization, shared by both ways of uploading. */
@Injectable()
export class MediaStorageService {
  private readonly logger = new Logger(MediaStorageService.name);

  constructor(
    private readonly mediaRepository: ExerciseMediaRepository,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  /** Records the media, removing what was unused for 24 hours along the way. */
  async reserve(organizationId: string, media: NewMedia, now = new Date()) {
    const { outcome, unused } = await this.mediaRepository.reserve(
      organizationId,
      media,
      {
        before: new Date(now.getTime() - UNUSED_MEDIA_LIFETIME_MS),
        limit: MAX_ORGANIZATION_MEDIA_BYTES,
      },
    );
    await this.removeFiles(unused.flatMap((old) => keysOf(old)));
    if (outcome === 'storage_full') throw mediaStorageFull();
    if (outcome === 'no_organization') {
      throw new NotFoundException('Organization not found');
    }
  }

  /**
   * Records a file of the platform catalog, which has no quota, removing what
   * was unused for 24 hours along the way.
   */
  async register(media: NewMedia, now = new Date()) {
    const unused = await this.mediaRepository.addPlatform(
      media,
      new Date(now.getTime() - UNUSED_MEDIA_LIFETIME_MS),
    );
    await this.removeFiles(unused.flatMap((old) => keysOf(old)));
  }

  /** A file left behind is harmless; only its key is logged. */
  async removeFiles(keys: string[]) {
    if (!keys.length) return;
    try {
      await this.disk.delete(keys);
    } catch {
      this.logger.warn(`Orphan files could not be removed: ${keys.join(', ')}`);
    }
  }
}
