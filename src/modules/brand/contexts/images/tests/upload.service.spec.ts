import type { StorageDisk } from '@nestjs/storage';
import { describe, expect, it, vi } from 'vitest';
import { fakeBrand, LOGO } from '../../tests/fakeBrand';
import type { ImageProcessor } from '@shared/media/imageProcessor';
import { UploadImageService } from '../upload.service';

const NOW = new Date('2027-01-02T00:00:00Z');

function run(options: Parameters<typeof fakeBrand>[0] = {}) {
  const fake = fakeBrand(options);
  const disk = { put: vi.fn(), delete: vi.fn() };
  const processor = {
    process: vi
      .fn()
      .mockResolvedValue({ data: Buffer.from('x'), width: 10, height: 20 }),
  };
  const service = new UploadImageService(
    fake.repository,
    processor as unknown as ImageProcessor,
    disk as unknown as StorageDisk,
  );
  return { fake, disk, result: service.execute('org', Buffer.from('in'), NOW) };
}

describe('UploadImageService', () => {
  it('stores the file inside the organization and records it', async () => {
    const { fake, disk, result } = run({ imageCount: 39 });

    const image = await result;

    expect(image).toEqual({ id: expect.any(String), width: 10, height: 20 });
    expect(disk.put).toHaveBeenCalledWith(
      `organizations/org/brand/${image.id}.webp`,
      expect.any(Buffer),
      { contentType: 'image/webp' },
    );
    expect(fake.locked.insertImage).toHaveBeenCalledWith(image);
    expect(disk.delete).not.toHaveBeenCalled();
  });

  it('removes images unused for 24 hours, keeping the ones in use', async () => {
    const { fake, disk, result } = run({
      brand: { logoImageId: LOGO },
      unused: ['old'],
    });

    await result;

    expect(fake.locked.deleteImages).toHaveBeenCalledWith(
      [LOGO],
      new Date('2027-01-01T00:00:00Z'),
    );
    expect(disk.delete).toHaveBeenCalledWith([
      'organizations/org/brand/old.webp',
    ]);
  });

  it.each([
    [{ imageCount: 40 }, { errorCode: 'image_limit_reached' }],
    [{ found: false }, { status: 404 }],
  ])(
    'removes the file when the record fails with %o',
    async (options, refusal) => {
      const { fake, disk, result } = run(options);

      await expect(result).rejects.toMatchObject(refusal);
      expect(fake.locked.insertImage).not.toHaveBeenCalled();
      expect(disk.delete).toHaveBeenCalledWith([disk.put.mock.calls[0][0]]);
    },
  );

  it('succeeds when an old file cannot be removed', async () => {
    const { disk, result } = run({ unused: ['old'] });
    disk.delete.mockRejectedValue(new Error('down'));

    await expect(result).resolves.toMatchObject({ width: 10 });
  });
});
