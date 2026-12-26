import { randomUUID } from 'node:crypto';
import { HttpException, Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { MediaKind, MediaStatus } from '@config/database/schema';
import {
  mediaNotFound,
  mediaNotUploaded,
  mediaTooLarge,
  mediaTypeUnsupported,
} from '@shared/exercises/errors';
import {
  DIRECT_UPLOADS,
  isDirectUploadType,
  mediaKey,
  thumbnailKey,
  uploadKey,
} from '@shared/exercises/media';
import { keysOf, verifyUpload } from '@shared/exercises/mediaFiles';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import { ImageProcessor } from '@shared/media/imageProcessor';
import { ExerciseMediaRepository } from '@shared/repository';

const LIFETIME_MS = 15 * 60 * 1000;

/**
 * Files of the platform catalog: the same types, limits and verification of the
 * ones of a personal, with no quota.
 */
@Injectable()
export class CatalogMediaService {
  constructor(
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly storage: MediaStorageService,
    private readonly imageProcessor: ImageProcessor,
    private readonly signer: MediaSigner,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  async image(input: Buffer) {
    const data = await this.process(input);
    const media = {
      id: randomUUID(),
      kind: MediaKind.IMAGE,
      contentType: 'image/webp',
      size: data.length,
      status: MediaStatus.READY,
      hasThumbnail: true,
    };
    const key = mediaKey({ ...media, organizationId: null });
    const small = thumbnailKey({ ...media, organizationId: null });
    const thumbnail = await this.imageProcessor.thumbnail(data);
    await this.disk.put(key, data, { contentType: media.contentType });
    await this.disk.put(small, thumbnail, { contentType: media.contentType });
    try {
      await this.storage.register(media);
    } catch (error) {
      await this.storage.removeFiles([key, small]);
      throw error;
    }
    return { id: media.id, kind: media.kind };
  }

  async upload({ contentType, size }: { contentType: string; size: number }) {
    if (!isDirectUploadType(contentType)) throw mediaTypeUnsupported();
    const { kind, maxBytes } = DIRECT_UPLOADS[contentType];
    if (size > maxBytes) throw mediaTooLarge();

    const id = randomUUID();
    const status = MediaStatus.PENDING;
    await this.storage.register({ id, kind, contentType, size, status });
    const upload = await this.disk.signedUpload(uploadKey(null, id), {
      contentType,
      contentLength: size,
      expiresIn: LIFETIME_MS,
    });
    return {
      id,
      upload: {
        url: upload.url,
        method: upload.method,
        headers: upload.headers,
        expiresAt: upload.expiresAt.toISOString(),
      },
    };
  }

  /** Repeating it is harmless. */
  async complete(mediaId: string) {
    const result = await this.mediaRepository.withMedia(
      null,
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

  async url(mediaId: string) {
    const media = await this.mediaRepository.findPlatform(mediaId);
    if (!media) throw mediaNotFound();
    return this.signer.sign(media);
  }

  private async process(input: Buffer) {
    try {
      return (await this.imageProcessor.process(input)).data;
    } catch (error) {
      // The processor speaks of brand images: the codes here are of media.
      const status = (error as HttpException).getStatus?.();
      if (status === 413) throw mediaTooLarge();
      if (status === 415) throw mediaTypeUnsupported();
      throw error;
    }
  }
}
