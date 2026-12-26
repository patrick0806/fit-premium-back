import { describe, expect, it, vi } from 'vitest';
import {
  fakeMedia,
  media,
  memoryDisk,
} from '@modules/exercises/contexts/tests/fakeExercises';
import { MediaStorageService } from '../mediaStorage.service';

const NOW = new Date('2027-01-02T00:00:00Z');
const fresh = media({ id: 'new' });

function setup(result: object = { outcome: 'saved', unused: [] }) {
  const { mocks, repository } = fakeMedia();
  mocks.reserve.mockResolvedValue(result);
  const disk = memoryDisk();
  const service = new MediaStorageService(repository, disk);
  return { mocks, disk, service };
}

describe('MediaStorageService', () => {
  it('records within 2 GB, removing what was unused for 24 hours', async () => {
    const { mocks, disk, service } = setup({
      outcome: 'saved',
      unused: [
        media({ id: 'old' }),
        media({ id: 'cat', organizationId: null }),
      ],
    });
    const remove = vi.spyOn(disk, 'delete');

    await service.reserve('org', fresh, NOW);

    expect(mocks.reserve).toHaveBeenCalledWith('org', fresh, {
      before: new Date('2027-01-01T00:00:00Z'),
      limit: 2 * 1024 ** 3,
    });
    expect(remove).toHaveBeenCalledWith([
      'uploads/org/old',
      'organizations/org/exercises/old.mp4',
      'organizations/org/exercises/old.thumb.webp',
      'uploads/catalog/cat',
      'catalog/exercises/cat.mp4',
      'catalog/exercises/cat.thumb.webp',
    ]);
  });

  it.each([
    ['storage_full', { errorCode: 'media_storage_full' }],
    ['no_organization', { status: 404 }],
  ])('refuses when %s', async (outcome, error) => {
    const { service } = setup({ outcome, unused: [] });

    await expect(service.reserve('org', fresh)).rejects.toMatchObject(error);
  });

  it('only warns when a file cannot be removed', async () => {
    const { disk, service } = setup();
    vi.spyOn(disk, 'delete').mockRejectedValue(new Error('offline'));

    await expect(service.removeFiles(['a'])).resolves.toBeUndefined();
  });
});
