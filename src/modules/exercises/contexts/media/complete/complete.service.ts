import { Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { MediaStatus } from '@config/database/schema';
import {
  mediaNotFound,
  mediaNotUploaded,
  mediaTooLarge,
  mediaTypeUnsupported,
} from '@shared/exercises/errors';
import { keysOf, verifyUpload } from '@shared/exercises/mediaFiles';
import { ExerciseMediaRepository } from '@shared/repository';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';

/** Verifies a file sent by the browser. Repeating it is harmless. */
@Injectable()
export class CompleteUploadService {
  constructor(
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly storage: MediaStorageService,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  async execute(organizationId: string, mediaId: string) {
    const result = await this.mediaRepository.withMedia(
      organizationId,
      mediaId,
      async ({ media, markReady, remove }) => {
        if (media.status === MediaStatus.READY) return { media };
        const problem = await verifyUpload(this.disk, media);
        if (!problem) await markReady();
        else if (problem !== 'not_uploaded') await remove();
        return { media, problem };
      },
    );
    if (!result) throw mediaNotFound();
    const { media, problem } = result;
    if (problem === 'not_uploaded') throw mediaNotUploaded();
    if (problem) {
      await this.storage.removeFiles(keysOf(media));
      throw problem === 'size' ? mediaTooLarge() : mediaTypeUnsupported();
    }
    return { id: media.id, kind: media.kind };
  }
}
