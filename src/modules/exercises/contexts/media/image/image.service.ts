import { randomUUID } from 'node:crypto';
import { HttpException, Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { MediaKind, MediaStatus } from '@config/database/schema';
import { mediaTooLarge, mediaTypeUnsupported } from '@shared/exercises/errors';
import { mediaKey, thumbnailKey } from '@shared/exercises/media';
import { ImageProcessor } from '@shared/media/imageProcessor';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';

/** Images are small and go through the API, which drops their metadata. */
@Injectable()
export class UploadExerciseImageService {
  constructor(
    private readonly imageProcessor: ImageProcessor,
    private readonly storage: MediaStorageService,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  async execute(organizationId: string, input: Buffer) {
    const data = await this.process(input);
    const media = {
      id: randomUUID(),
      kind: MediaKind.IMAGE,
      contentType: 'image/webp',
      size: data.length,
      status: MediaStatus.READY,
      hasThumbnail: true,
    };
    const key = mediaKey({ ...media, organizationId });
    const small = thumbnailKey({ ...media, organizationId });
    const thumbnail = await this.imageProcessor.thumbnail(data);
    await this.disk.put(key, data, { contentType: media.contentType });
    await this.disk.put(small, thumbnail, { contentType: media.contentType });
    try {
      await this.storage.reserve(organizationId, media);
    } catch (error) {
      await this.storage.removeFiles([key, small]);
      throw error;
    }
    return { id: media.id, kind: media.kind };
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
