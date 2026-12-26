import { describe, expect, it, vi } from 'vitest';
import type { ExerciseMedia } from '@config/database/schema';
import { keysOf } from '../mediaFiles';
import { MediaSigner } from '../mediaSigner';
import { previewOf } from '../preview';

const media = (id: string, kind: string, hasThumbnail: boolean) =>
  [
    id,
    { id, kind, hasThumbnail, organizationId: 'org', contentType: 'image/webp' },
  ] as [string, ExerciseMedia];

describe('previews of a list', () => {
  it('signs only the small version, and none for video', async () => {
    const signedUrl = vi.fn(async (key: string) => `signed:${key}`);
    const previews = await new MediaSigner({ signedUrl } as never).previews(
      new Map([media('a', 'IMAGE', true), media('b', 'VIDEO', false)]),
    );

    expect(previewOf(previews, 'a')).toEqual({
      mediaKind: 'IMAGE',
      thumbnailUrl: 'signed:organizations/org/exercises/a.thumb.webp',
    });
    expect(previewOf(previews, 'b')).toEqual({
      mediaKind: 'VIDEO',
      thumbnailUrl: null,
    });
    expect(previewOf(previews, null).mediaKind).toBeNull();
    expect(signedUrl).toHaveBeenCalledTimes(1);
  });

  it('removes the small version with the file', () => {
    expect(keysOf(media('a', 'IMAGE', true)[1])).toContain(
      'organizations/org/exercises/a.thumb.webp',
    );
  });
});
