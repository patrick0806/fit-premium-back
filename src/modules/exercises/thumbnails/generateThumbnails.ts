import type { StorageDisk } from '@nestjs/storage';
import { mediaKey, thumbnailKey } from '@shared/exercises/media';
import type { ImageProcessor } from '@shared/media/imageProcessor';
import type { ThumbnailsRepository } from './thumbnails.repository';

const BATCH = 50;
/** Lower than every id. */
const FIRST = '00000000-0000-0000-0000-000000000000';

/**
 * The small version of the images uploaded before it existed. It can be run
 * again: what is done is skipped, what failed is tried once more.
 */
export async function generateThumbnails(
  repository: ThumbnailsRepository,
  disk: StorageDisk,
  processor: ImageProcessor,
  print: (line: string) => void,
): Promise<{ done: number; failed: number }> {
  let done = 0;
  let failed = 0;
  let after = FIRST;
  for (;;) {
    const batch = await repository.pending(after, BATCH);
    if (!batch.length) return { done, failed };
    for (const media of batch) {
      after = media.id;
      try {
        const { body } = await disk.get(mediaKey(media));
        const chunks: Buffer[] = [];
        for await (const chunk of body) chunks.push(chunk as Buffer);
        const small = await processor.thumbnail(Buffer.concat(chunks));
        await disk.put(thumbnailKey(media), small, {
          contentType: 'image/webp',
        });
        await repository.markDone(media.id);
        done++;
      } catch {
        failed++;
        print(`Could not generate the thumbnail of ${media.id}.`);
      }
    }
  }
}
