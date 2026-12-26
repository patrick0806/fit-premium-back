import { describe, expect, it, vi } from 'vitest';
import {
  fakeMedia,
  media,
  memoryDisk,
} from '@modules/exercises/contexts/tests/fakeExercises';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import { MediaStatus } from '@config/database/schema';
import { CatalogMediaService } from '../media.service';

const MB = 1024 * 1024;
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 16]),
  Buffer.from('ftypisom0000'),
]);
const platform = (values: object = {}) =>
  media({ organizationId: null, status: MediaStatus.PENDING, ...values });

function setup({
  found = null as ReturnType<typeof platform> | null,
  processed = Buffer.from('webp') as Buffer | { status: number },
} = {}) {
  const { repository } = fakeMedia();
  const markReady = vi.fn();
  const remove = vi.fn();
  const addPlatform = vi.fn().mockResolvedValue([]);
  Object.assign(repository, {
    addPlatform,
    findPlatform: vi.fn().mockResolvedValue(found),
    withMedia: vi.fn(async (_org, _id, work) =>
      found ? work({ media: found, markReady, remove }) : null,
    ),
  });
  const disk = memoryDisk();
  const storage = new MediaStorageService(repository, disk);
  const process = vi.fn(async () => {
    if (Buffer.isBuffer(processed)) return { data: processed };
    throw Object.assign(new Error('image'), {
      getStatus: () => processed.status,
    });
  });
  const service = new CatalogMediaService(
    repository,
    storage,
    { process, thumbnail: vi.fn(async () => Buffer.from('small')) } as never,
    { sign: vi.fn().mockResolvedValue({ id: 'signed' }) } as never,
    disk,
  );
  return { service, disk, storage, markReady, remove, addPlatform };
}

describe('CatalogMediaService', () => {
  it('stores an image under the catalog, without quota', async () => {
    const { service, disk, addPlatform } = setup();

    const saved = await service.image(Buffer.from('png'));

    expect(saved.kind).toBe('IMAGE');
    expect(addPlatform).toHaveBeenCalledOnce();
    await expect(
      disk.exists(`catalog/exercises/${saved.id}.webp`),
    ).resolves.toBe(true);
  });

  it('removes the image when it cannot be recorded', async () => {
    const { service, storage, addPlatform } = setup();
    addPlatform.mockRejectedValue(new Error('database'));
    const removeFiles = vi.spyOn(storage, 'removeFiles');

    await expect(service.image(Buffer.from('png'))).rejects.toThrow('database');
    expect(removeFiles).toHaveBeenCalledWith([
      expect.stringContaining('.webp'),
      expect.stringContaining('.thumb.webp'),
    ]);
  });

  it.each([
    [413, 'media_too_large'],
    [415, 'media_type_unsupported'],
  ])('answers %s with the code of media', async (status, errorCode) => {
    const { service } = setup({ processed: { status } });

    await expect(service.image(Buffer.from('x'))).rejects.toMatchObject({
      errorCode,
    });
  });

  it('keeps any other failure of the processor', async () => {
    const { service } = setup({ processed: { status: 500 } });

    await expect(service.image(Buffer.from('x'))).rejects.toThrow('image');
  });

  it('authorizes a video at the upload address of the catalog', async () => {
    const { service, disk } = setup();
    const signed = vi.spyOn(disk, 'signedUpload').mockResolvedValue({
      url: 'https://bucket.test/u',
      method: 'PUT',
      headers: {},
      expiresAt: new Date('2027-01-01T00:00:00Z'),
    } as never);

    const { id } = await service.upload({ contentType: 'video/mp4', size: MB });

    expect(signed.mock.calls[0][0]).toBe(`uploads/catalog/${id}`);
  });

  it.each([
    ['video/webm', 1, 'media_type_unsupported'],
    ['image/gif', 11 * MB, 'media_too_large'],
  ])('refuses %s of %s bytes', async (contentType, size, errorCode) => {
    await expect(
      setup().service.upload({ contentType, size }),
    ).rejects.toMatchObject({ errorCode });
  });

  it('accepts a verified file, and repeats it', async () => {
    const found = platform({ size: MP4.length });
    const { service, disk, markReady } = setup({ found });
    await disk.put('uploads/catalog/media', MP4, { contentType: 'video/mp4' });

    await expect(service.complete('media')).resolves.toMatchObject({
      id: 'media',
    });
    expect(markReady).toHaveBeenCalledOnce();

    const done = setup({ found: platform({ status: MediaStatus.READY }) });
    await done.service.complete('media');
    expect(done.markReady).not.toHaveBeenCalled();
  });

  it.each([
    ['of another size', 999, MP4, 'media_too_large'],
    ['of another content', 16, Buffer.alloc(16), 'media_type_unsupported'],
  ])('refuses and removes a file %s', async (_, size, body, errorCode) => {
    const { service, disk, remove } = setup({ found: platform({ size }) });
    await disk.put('uploads/catalog/media', body, {
      contentType: 'video/mp4',
    });

    await expect(service.complete('media')).rejects.toMatchObject({
      errorCode,
    });
    expect(remove).toHaveBeenCalledOnce();
  });

  it('tells of an upload that did not happen, or of no record', async () => {
    await expect(
      setup({ found: platform() }).service.complete('media'),
    ).rejects.toMatchObject({ errorCode: 'media_not_uploaded' });
    await expect(setup().service.complete('media')).rejects.toMatchObject({
      errorCode: 'media_not_found',
    });
  });

  it('signs a file of the platform only', async () => {
    await expect(
      setup({ found: platform() }).service.url('m'),
    ).resolves.toEqual({ id: 'signed' });
    await expect(setup().service.url('m')).rejects.toMatchObject({
      errorCode: 'media_not_found',
    });
  });
});
