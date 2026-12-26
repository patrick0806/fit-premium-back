import { describe, expect, it } from 'vitest';
import { fakeMedia, media, memoryDisk } from '../../../tests/fakeExercises';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { MediaUrlService } from '../url.service';

describe('MediaUrlService', () => {
  it('signs an inline address valid for one hour', async () => {
    const { mocks, repository } = fakeMedia();
    mocks.findVisible.mockResolvedValue(media());
    const disk = memoryDisk();
    const before = Date.now();

    const result = await new MediaUrlService(
      repository,
      new MediaSigner(disk),
    ).execute('org', 'media');

    const claims = disk.verifySignedUrl(result.url, 'GET');
    expect(claims.key).toBe('organizations/org/exercises/media.mp4');
    expect(claims.contentDisposition).toBe('inline');
    expect(claims.expiresAt.getTime() - before).toBeLessThanOrEqual(3_600_000);
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThanOrEqual(
      before + 3_600_000,
    );
    expect(mocks.findVisible).toHaveBeenCalledWith('org', 'media');
  });

  it('reads a catalog file from the catalog folder', async () => {
    const disk = memoryDisk();

    const result = await new MediaSigner(disk).sign(
      media({ organizationId: null }),
    );

    expect(disk.verifySignedUrl(result.url, 'GET').key).toBe(
      'catalog/exercises/media.mp4',
    );
  });

  it('refuses media the organization cannot see', async () => {
    const { mocks, repository } = fakeMedia();
    mocks.findVisible.mockResolvedValue(null);

    await expect(
      new MediaUrlService(repository, new MediaSigner(memoryDisk())).execute(
        'org',
        'media',
      ),
    ).rejects.toMatchObject({ errorCode: 'media_not_found' });
  });
});
