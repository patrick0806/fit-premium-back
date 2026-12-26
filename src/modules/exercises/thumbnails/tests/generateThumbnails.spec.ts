import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { generateThumbnails } from '../generateThumbnails';

const media = (id: string) => ({
  id,
  organizationId: 'org',
  contentType: 'image/webp',
});

describe('generateThumbnails', () => {
  it('stores the small version and keeps going after a failure', async () => {
    const repository = {
      pending: vi
        .fn()
        .mockResolvedValueOnce([media('a'), media('b')])
        .mockResolvedValue([]),
      markDone: vi.fn(),
    };
    const disk = {
      get: vi.fn(async (key: string) => {
        if (key.includes('/a.')) throw new Error('gone');
        return { body: Readable.from([Buffer.from('image')]) };
      }),
      put: vi.fn(),
    };
    const lines: string[] = [];

    const result = await generateThumbnails(
      repository as never,
      disk as never,
      { thumbnail: vi.fn(async () => Buffer.from('small')) } as never,
      (line) => lines.push(line),
    );

    expect(result).toEqual({ done: 1, failed: 1 });
    expect(disk.put).toHaveBeenCalledWith(
      'organizations/org/exercises/b.thumb.webp',
      Buffer.from('small'),
      { contentType: 'image/webp' },
    );
    expect(repository.markDone).toHaveBeenCalledWith('b');
    expect(repository.pending).toHaveBeenLastCalledWith('b', 50);
    expect(lines).toEqual(['Could not generate the thumbnail of a.']);
  });
});
