import { describe, expect, it, vi } from 'vitest';
import type { AnimationLock } from '../animations.schema';
import { seedMedia, type SeedMediaDependencies } from '../seedMedia';

const MP4 = Buffer.from('\0\0\0\x18ftypisom', 'latin1');
const lock = {
  repository: 'owner/name',
  commit: 'a'.repeat(40),
  files: { plank: { size: MP4.length, sha256: 'b'.repeat(64) } },
} as AnimationLock;
const map = [{ key: 'prancha', nameEn: 'Plank', animation: 'plank' }];

type Target = { id: string; mediaId: string | null; curatedAt: Date | null };
const free: Target = { id: 'exercise', mediaId: null, curatedAt: null };

function setup({
  target = free as Target | undefined,
  removed = [] as string[],
} = {}) {
  const attach = vi.fn(() => Promise.resolve(true));
  const disk = {
    put: vi.fn(() => Promise.resolve({})),
    delete: vi.fn(() => Promise.resolve()),
  };
  const load = vi.fn(() => Promise.resolve(MP4));
  const dependencies = {
    repository: {
      targets: () =>
        Promise.resolve({
          exercises: new Map(target ? [['prancha', target]] : []),
          removedKeys: new Set(removed),
        }),
      attach,
    },
    disk,
    load,
  } as unknown as SeedMediaDependencies;
  return { dependencies, attach, disk, load };
}

describe('seed of the animations', () => {
  it('sends the file and marks it as an animation', async () => {
    const { dependencies, attach, disk } = setup();

    const totals = await seedMedia(map, lock, dependencies);

    expect(totals.uploaded).toBe(1);
    expect(disk.put).toHaveBeenCalledWith(
      expect.stringMatching(/^catalog\/exercises\/.+\.mp4$/),
      MP4,
      { contentType: 'video/mp4' },
    );
    expect(attach).toHaveBeenCalledWith(
      'exercise',
      expect.objectContaining({ isAnimation: true, organizationId: null }),
    );
    expect(disk.delete).not.toHaveBeenCalled();
  });

  it.each([
    [
      'has a file',
      { target: { ...free, mediaId: 'm' } },
      'skippedHasMedia' as const,
    ],
    [
      'was edited',
      { target: { ...free, curatedAt: new Date() } },
      'skippedEdited' as const,
    ],
    ['was removed', { removed: ['prancha'] }, 'skippedRemoved' as const],
  ])('leaves alone what %s', async (_, state, counted) => {
    const { dependencies, load } = setup(state);

    const totals = await seedMedia(map, lock, dependencies);

    expect(totals[counted]).toBe(1);
    expect(load).not.toHaveBeenCalled();
  });

  it('counts the exercises without an animation', async () => {
    const { dependencies } = setup();

    const totals = await seedMedia(
      [{ ...map[0], animation: null }],
      lock,
      dependencies,
    );

    expect(totals.withoutAnimation).toBe(1);
  });

  it('simulates without downloading, even before the catalog exists', async () => {
    const { dependencies, load, disk } = setup({ target: undefined });

    const totals = await seedMedia(map, lock, dependencies, { dryRun: true });

    expect(totals.uploaded).toBe(1);
    expect(load).not.toHaveBeenCalled();
    expect(disk.put).not.toHaveBeenCalled();
  });

  it('goes on after a failure, saying which', async () => {
    const { dependencies, load } = setup();
    load.mockRejectedValueOnce(new Error('Download failed: 500'));
    const log = vi.fn();

    const totals = await seedMedia(map, lock, { ...dependencies, log });

    expect(totals.failed).toBe(1);
    expect(log).toHaveBeenCalledWith('Failed: prancha (Download failed: 500)');
  });

  it('refuses what is not a video', async () => {
    const { dependencies, load, disk } = setup();
    load.mockResolvedValueOnce(Buffer.from('<html>'));

    const totals = await seedMedia(map, lock, dependencies);

    expect(totals.failed).toBe(1);
    expect(disk.put).not.toHaveBeenCalled();
  });

  it.each([
    ['the exercise got a file meanwhile', () => Promise.resolve(false)],
    ['saving fails', () => Promise.reject(new Error('down'))],
  ])('removes the file it sent when %s', async (_, result) => {
    const { dependencies, attach, disk } = setup();
    attach.mockImplementationOnce(result);

    await seedMedia(map, lock, dependencies);

    expect(disk.delete).toHaveBeenCalledTimes(1);
  });
});
