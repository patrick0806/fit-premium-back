import { StorageFileNotFoundError, type StorageDisk } from '@nestjs/storage';
import type { ExerciseMedia } from '@config/database/schema';
import {
  matchesContent,
  mediaKey,
  thumbnailKey,
  uploadKey,
} from './media';

export type UploadProblem = 'not_uploaded' | 'size' | 'content';

/** Every place a file of the record may be in. */
export const keysOf = (media: ExerciseMedia) => [
  uploadKey(media.organizationId, media.id),
  mediaKey(media),
  thumbnailKey(media),
];

/**
 * Moves before reading: the signed address only writes to the upload key, so
 * what is verified here can no longer be replaced.
 */
export async function verifyUpload(
  disk: StorageDisk,
  media: ExerciseMedia,
): Promise<UploadProblem | undefined> {
  const key = mediaKey(media);
  try {
    await disk.move(uploadKey(media.organizationId, media.id), key);
  } catch (error) {
    // An attempt that stopped halfway may have moved it already.
    if (!(error instanceof StorageFileNotFoundError)) throw error;
  }
  try {
    const file = await disk.stat(key);
    if (file.size !== media.size) return 'size';
    if (file.contentType !== media.contentType) return 'content';
    const { body } = await disk.get(key, { range: { start: 0, end: 11 } });
    const chunks: Buffer[] = [];
    for await (const chunk of body) chunks.push(chunk as Buffer);
    const head = Buffer.concat(chunks);
    return matchesContent(media.contentType, head) ? undefined : 'content';
  } catch (error) {
    if (error instanceof StorageFileNotFoundError) return 'not_uploaded';
    throw error;
  }
}
