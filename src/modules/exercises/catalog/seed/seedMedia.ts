import { randomUUID } from 'node:crypto';
import type { StorageDisk } from '@nestjs/storage';
import { MediaKind, MediaStatus } from '@config/database/schema';
import { matchesContent, mediaKey } from '@shared/exercises/media';
import type { CatalogMediaRepository } from '@shared/repository/catalogMedia.repository';
import type { AnimationLock, AnimationMap } from './animations.schema';

const CONTENT_TYPE = 'video/mp4';

export interface SeedMediaTotals {
  uploaded: number;
  skippedHasMedia: number;
  skippedEdited: number;
  skippedRemoved: number;
  withoutAnimation: number;
  failed: number;
}

export interface SeedMediaDependencies {
  repository: Pick<CatalogMediaRepository, 'targets' | 'attach'>;
  disk: Pick<StorageDisk, 'put' | 'delete'>;
  load: (
    id: string,
    expected: AnimationLock['files'][string],
  ) => Promise<Buffer>;
  log?: (message: string) => void;
}

/**
 * Gives each exercise of the catalog its animation. Only what has no file and
 * no administrator touched: running again completes what failed.
 */
export async function seedMedia(
  map: AnimationMap,
  lock: AnimationLock,
  { repository, disk, load, log = () => {} }: SeedMediaDependencies,
  { dryRun = false } = {},
): Promise<SeedMediaTotals> {
  const { exercises, removedKeys } = await repository.targets();
  const totals: SeedMediaTotals = {
    uploaded: 0,
    skippedHasMedia: 0,
    skippedEdited: 0,
    skippedRemoved: 0,
    withoutAnimation: 0,
    failed: 0,
  };

  for (const { key, animation } of map) {
    const exercise = exercises.get(key);
    if (!animation) totals.withoutAnimation += 1;
    else if (removedKeys.has(key)) totals.skippedRemoved += 1;
    else if (exercise?.mediaId) totals.skippedHasMedia += 1;
    else if (exercise?.curatedAt) totals.skippedEdited += 1;
    // A simulation on a new database: the catalog was not saved.
    else if (dryRun) totals.uploaded += 1;
    else if (!exercise) totals.skippedRemoved += 1;
    else {
      try {
        const attached = await upload(exercise.id, animation);
        totals[attached ? 'uploaded' : 'skippedHasMedia'] += 1;
      } catch (error) {
        totals.failed += 1;
        log(`Failed: ${key} (${(error as Error).message})`);
      }
    }
  }
  return totals;

  async function upload(exerciseId: string, animation: string) {
    const data = await load(animation, lock.files[animation]);
    if (!matchesContent(CONTENT_TYPE, data.subarray(0, 12))) {
      throw new Error('Not an MP4 file');
    }
    const media = {
      id: randomUUID(),
      organizationId: null,
      kind: MediaKind.VIDEO,
      contentType: CONTENT_TYPE,
      size: data.length,
      status: MediaStatus.READY,
      isAnimation: true,
    };
    const stored = mediaKey(media);
    await disk.put(stored, data, { contentType: CONTENT_TYPE });
    let attached = false;
    try {
      attached = await repository.attach(exerciseId, media);
    } finally {
      // Nothing points to it: it must not stay behind.
      if (!attached) await disk.delete([stored]);
    }
    return attached;
  }
}
