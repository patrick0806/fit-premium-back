import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { ImageProcessor } from '@shared/media/imageProcessor';
import { memoryDisk } from '../../../tests/fakeExercises';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import { UploadExerciseImageService } from '../image.service';

const photo = () =>
  sharp({
    create: { width: 20, height: 10, channels: 3, background: '#f00' },
  })
    .jpeg()
    .withExif({ IFD0: { Copyright: 'secret place' } })
    .toBuffer();

function setup(reserve = vi.fn()) {
  const disk = memoryDisk();
  const storage = { reserve, removeFiles: vi.fn() };
  const service = new UploadExerciseImageService(
    new ImageProcessor(),
    storage as unknown as MediaStorageService,
    disk,
  );
  return { disk, storage, service };
}

describe('UploadExerciseImageService', () => {
  it('stores a WebP without metadata, already verified', async () => {
    const { disk, storage, service } = setup();

    const result = await service.execute('org', await photo());

    const key = `organizations/org/exercises/${result.id}.webp`;
    const stored = await disk.getBuffer(key);
    const metadata = await sharp(stored).metadata();
    expect(result.kind).toBe('IMAGE');
    expect(metadata.format).toBe('webp');
    expect(metadata.exif).toBeUndefined();
    expect(storage.reserve).toHaveBeenCalledWith('org', {
      id: result.id,
      kind: 'IMAGE',
      contentType: 'image/webp',
      size: stored.length,
      status: 'READY',
      hasThumbnail: true,
    });
    const small = await disk.getBuffer(
      `organizations/org/exercises/${result.id}.thumb.webp`,
    );
    expect(await sharp(small).metadata()).toMatchObject({
      format: 'webp',
      width: 160,
      height: 160,
    });
  });

  it.each([
    ['a GIF', Buffer.from('GIF89a......')],
    ['text', Buffer.from('not an image')],
  ])('refuses %s', async (_, input) => {
    const { storage, service } = setup();

    await expect(service.execute('org', input)).rejects.toMatchObject({
      status: 415,
      errorCode: 'media_type_unsupported',
    });
    expect(storage.reserve).not.toHaveBeenCalled();
  });

  it('refuses an image with too many pixels', async () => {
    const huge = await sharp({
      create: { width: 7000, height: 6000, channels: 3, background: '#000' },
    })
      .png()
      .toBuffer();

    await expect(setup().service.execute('org', huge)).rejects.toMatchObject({
      errorCode: 'media_too_large',
    });
  });

  it('removes the file when there is no space', async () => {
    const full = vi.fn().mockRejectedValue(new Error('full'));
    const { storage, service } = setup(full);

    await expect(service.execute('org', await photo())).rejects.toThrow('full');
    expect(storage.removeFiles).toHaveBeenCalledWith([
      expect.stringMatching(/^organizations\/org\/exercises\/.+\.webp$/),
      expect.stringMatching(/\.thumb\.webp$/),
    ]);
  });
});
