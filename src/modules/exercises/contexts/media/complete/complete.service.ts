import { Injectable } from '@nestjs/common';
import {
  InjectDisk,
  StorageFileNotFoundError,
  type StorageDisk,
} from '@nestjs/storage';
import { MediaStatus, type ExerciseMedia } from '@config/database/schema';
import {
  mediaNotFound,
  mediaNotUploaded,
  mediaTooLarge,
  mediaTypeUnsupported,
} from '@shared/exercises/errors';
import { matchesContent, mediaKey, uploadKey } from '@shared/exercises/media';
import { ExerciseMediaRepository } from '@shared/repository';
import { keysOf, MediaStorageService } from '../storage/storage.service';

type Problem = 'not_uploaded' | 'size' | 'content';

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
        const problem = await this.verify(organizationId, media);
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

  /**
   * Moves before reading: the signed address only writes to the upload key, so
   * what is verified here can no longer be replaced.
   */
  private async verify(
    organizationId: string,
    media: ExerciseMedia,
  ): Promise<Problem | undefined> {
    const key = mediaKey(media);
    try {
      await this.disk.move(uploadKey(organizationId, media.id), key);
    } catch (error) {
      // An attempt that stopped halfway may have moved it already.
      if (!(error instanceof StorageFileNotFoundError)) throw error;
    }
    try {
      const file = await this.disk.stat(key);
      if (file.size !== media.size) return 'size';
      if (file.contentType !== media.contentType) return 'content';
      const { body } = await this.disk.get(key, { range: { start: 0, end: 11 } });
      const chunks: Buffer[] = [];
      for await (const chunk of body) chunks.push(chunk as Buffer);
      const head = Buffer.concat(chunks);
      return matchesContent(media.contentType, head) ? undefined : 'content';
    } catch (error) {
      if (error instanceof StorageFileNotFoundError) return 'not_uploaded';
      throw error;
    }
  }
}
