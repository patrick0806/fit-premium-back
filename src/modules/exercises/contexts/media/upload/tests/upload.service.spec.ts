import { describe, expect, it, vi } from 'vitest';
import { memoryDisk } from '../../../tests/fakeExercises';
import type { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import { CreateUploadService } from '../upload.service';

const MB = 1024 * 1024;

function setup(reserve = vi.fn()) {
  const disk = memoryDisk();
  const service = new CreateUploadService(
    { reserve } as unknown as MediaStorageService,
    disk,
  );
  return { reserve, disk, service };
}

describe('CreateUploadService', () => {
  it.each([
    ['video/mp4', 'VIDEO', 50 * MB],
    ['image/gif', 'GIF', 10 * MB],
  ])('authorizes %s up to its limit', async (contentType, kind, size) => {
    const { reserve, disk, service } = setup();

    const { id, upload } = await service.execute('org', { contentType, size });

    expect(reserve).toHaveBeenCalledWith('org', {
      id,
      kind,
      contentType,
      size,
      status: 'PENDING',
    });
    const claims = disk.verifySignedUrl(upload.url, 'PUT');
    expect(claims).toMatchObject({
      key: `uploads/org/${id}`,
      contentType,
      contentLength: size,
    });
    const minutes = (claims.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
    expect(upload.headers).toEqual({ 'content-type': contentType });
  });

  it.each([
    ['video/quicktime', 1, { errorCode: 'media_type_unsupported' }],
    ['image/png', 1, { errorCode: 'media_type_unsupported' }],
    ['toString', 1, { errorCode: 'media_type_unsupported' }],
    ['video/mp4', 50 * MB + 1, { errorCode: 'media_too_large' }],
    ['image/gif', 10 * MB + 1, { errorCode: 'media_too_large' }],
  ])('refuses %s with %i bytes', async (contentType, size, error) => {
    const { reserve, service } = setup();

    await expect(
      service.execute('org', { contentType, size }),
    ).rejects.toMatchObject(error);
    expect(reserve).not.toHaveBeenCalled();
  });

  it('gives no address when there is no space', async () => {
    const { disk, service } = setup(
      vi.fn().mockRejectedValue(new Error('full')),
    );
    const sign = vi.spyOn(disk, 'signedUpload');

    await expect(
      service.execute('org', { contentType: 'video/mp4', size: 1 }),
    ).rejects.toThrow('full');
    expect(sign).not.toHaveBeenCalled();
  });
});
