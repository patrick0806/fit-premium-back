import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { MediaStatus } from '@config/database/schema';
import { mediaTooLarge, mediaTypeUnsupported } from '@shared/exercises/errors';
import {
  DIRECT_UPLOADS,
  isDirectUploadType,
  uploadKey,
} from '@shared/exercises/media';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import type { CreateUploadDto } from './upload.schema';

const LIFETIME_MS = 15 * 60 * 1000;

/** Lets the browser send a video or GIF straight to the storage. */
@Injectable()
export class CreateUploadService {
  constructor(
    private readonly storage: MediaStorageService,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  async execute(
    organizationId: string,
    { contentType, size }: CreateUploadDto,
  ) {
    if (!isDirectUploadType(contentType)) throw mediaTypeUnsupported();
    const { kind, maxBytes } = DIRECT_UPLOADS[contentType];
    if (size > maxBytes) throw mediaTooLarge();

    const id = randomUUID();
    await this.storage.reserve(organizationId, {
      id,
      kind,
      contentType,
      size,
      status: MediaStatus.PENDING,
    });
    const upload = await this.disk.signedUpload(uploadKey(organizationId, id), {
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
}
