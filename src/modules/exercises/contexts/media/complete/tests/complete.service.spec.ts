import type { StorageDisk } from '@nestjs/storage';
import { describe, expect, it, vi } from 'vitest';
import type { ExerciseMedia } from '@config/database/schema';
import { fakeMedia, media, memoryDisk } from '../../../tests/fakeExercises';
import { MediaStorageService } from '@shared/exercises/mediaStorage.service';
import { CompleteUploadService } from '../complete.service';

const MP4 = Buffer.from('\0\0\0\x18ftypmp42....', 'latin1');
const pending = media({ status: 'PENDING' as ExerciseMedia['status'] });
const FINAL = 'organizations/org/exercises/media.mp4';
const UPLOAD = 'uploads/org/media';

async function setup(
  record: ExerciseMedia | null = pending,
  sent?: { data: Buffer; key?: string; type?: string },
) {
  const { mocks, repository } = fakeMedia(record);
  const disk: StorageDisk = memoryDisk();
  if (sent) {
    await disk.put(sent.key ?? UPLOAD, sent.data, {
      contentType: sent.type ?? 'video/mp4',
    });
  }
  const service = new CompleteUploadService(
    repository,
    new MediaStorageService(repository, disk),
    disk,
  );
  return { mocks, disk, run: () => service.execute('org', 'media') };
}

describe('CompleteUploadService', () => {
  it('moves a valid file out of the upload address and accepts it', async () => {
    const { mocks, disk, run } = await setup(pending, { data: MP4 });

    await expect(run()).resolves.toEqual({ id: 'media', kind: 'VIDEO' });
    expect(await disk.exists(FINAL)).toBe(true);
    expect(await disk.exists(UPLOAD)).toBe(false);
    expect(mocks.markReady).toHaveBeenCalled();
  });

  it('accepts a GIF by its signature', async () => {
    const data = Buffer.from('GIF89a..........');
    const gif = { ...pending, contentType: 'image/gif' };
    const { run } = await setup(gif, { data, type: 'image/gif' });

    await expect(run()).resolves.toMatchObject({ id: 'media' });
  });

  it('succeeds again without touching the accepted file', async () => {
    const { mocks, disk, run } = await setup(media(), {
      data: Buffer.from('a later upload..'),
    });
    const move = vi.spyOn(disk, 'move');

    await expect(run()).resolves.toMatchObject({ id: 'media' });
    expect(move).not.toHaveBeenCalled();
    expect(mocks.markReady).not.toHaveBeenCalled();
  });

  it('finishes an attempt that moved the file and stopped', async () => {
    const { mocks, run } = await setup(pending, { data: MP4, key: FINAL });

    await run();

    expect(mocks.markReady).toHaveBeenCalled();
  });

  it('tells that nothing was uploaded, keeping the record', async () => {
    const { mocks, run } = await setup();

    await expect(run()).rejects.toMatchObject({
      errorCode: 'media_not_uploaded',
    });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it.each([
    ['another size', Buffer.concat([MP4, MP4]), 'media_too_large'],
    [
      'other content',
      Buffer.from('<html>..........'),
      'media_type_unsupported',
    ],
  ])('refuses and removes a file of %s', async (_, data, errorCode) => {
    const { mocks, disk, run } = await setup(pending, { data });

    await expect(run()).rejects.toMatchObject({ errorCode });
    expect(mocks.remove).toHaveBeenCalled();
    expect(mocks.markReady).not.toHaveBeenCalled();
    expect(await disk.exists(FINAL)).toBe(false);
  });

  it('refuses another declared type', async () => {
    const { run } = await setup(pending, { data: MP4, type: 'image/gif' });

    await expect(run()).rejects.toMatchObject({
      errorCode: 'media_type_unsupported',
    });
  });

  it('refuses media of another organization', async () => {
    const { run } = await setup(null);

    await expect(run()).rejects.toMatchObject({ errorCode: 'media_not_found' });
  });

  it('does not treat a storage failure as a bad file', async () => {
    const { mocks, disk, run } = await setup(pending, { data: MP4 });
    vi.spyOn(disk, 'stat').mockRejectedValue(new Error('offline'));

    await expect(run()).rejects.toThrow('offline');
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
