import { randomUUID } from 'node:crypto';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { imageLimitReached } from '@shared/brand/errors';
import { imageKey } from '@shared/brand/imageKey';
import { pageContentSchema } from '@shared/brand/pageContent.schema';
import { referencedImageIds } from '@shared/brand/pageRules';
import { BrandsRepository } from '@shared/repository';
import { ImageProcessor } from '@shared/media/imageProcessor';

export const MAX_IMAGES = 40;
const UNUSED_LIFETIME_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class UploadImageService {
  private readonly logger = new Logger(UploadImageService.name);

  constructor(
    private readonly brandsRepository: BrandsRepository,
    private readonly imageProcessor: ImageProcessor,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  /**
   * The image is linked to the brand only when the owner saves. Processing and
   * writing happen outside the lock; the file is removed if the record fails.
   */
  async execute(organizationId: string, input: Buffer, now: Date = new Date()) {
    const { data, width, height } = await this.imageProcessor.process(input);
    const id = randomUUID();
    const key = imageKey(organizationId, id);
    await this.disk.put(key, data, { contentType: 'image/webp' });

    let unused: string[];
    try {
      unused = await this.record(organizationId, { id, width, height }, now);
    } catch (error) {
      await this.remove([key]);
      throw error;
    }
    await this.remove(unused.map((old) => imageKey(organizationId, old)));
    return { id, width, height };
  }

  private record(
    organizationId: string,
    image: { id: string; width: number; height: number },
    now: Date,
  ) {
    return this.brandsRepository.withBrandLock(
      organizationId,
      async (locked) => {
        if (!locked) {
          throw new NotFoundException('Organization not found');
        }
        const inUse = referencedImageIds(
          locked.brand.logoImageId,
          pageContentSchema.parse(locked.page.content),
        );
        const before = new Date(now.getTime() - UNUSED_LIFETIME_MS);
        const unused = await locked.deleteImages(inUse, before);
        if ((await locked.countImages()) >= MAX_IMAGES) {
          throw imageLimitReached();
        }
        await locked.insertImage(image);
        return unused;
      },
    );
  }

  /** A file left behind is harmless; only its key is logged. */
  private async remove(keys: string[]) {
    if (!keys.length) return;
    try {
      await this.disk.delete(keys);
    } catch {
      this.logger.warn(`Orphan files could not be removed: ${keys.join(', ')}`);
    }
  }
}
