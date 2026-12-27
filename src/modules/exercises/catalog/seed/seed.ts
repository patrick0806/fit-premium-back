import type { StorageDisk } from '@nestjs/storage';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Client } from 'pg';
import { parseCatalog } from '@shared/exercises/catalog.schema';
import { CatalogMediaRepository } from '@shared/repository/catalogMedia.repository';
import { PlatformAuditRepository } from '@shared/repository/platformAudit.repository';
import { syncCatalog } from '../catalogSync';
import { animationFiles } from './animationFiles';
import { parseAnimationLock, parseAnimationMap } from './animations.schema';
import { seedMedia } from './seedMedia';

export interface SeedInput {
  catalog: unknown;
  map: unknown;
  lock: unknown;
}

export interface SeedOptions {
  disk: StorageDisk;
  cacheDir: string;
  sourceDir?: string;
  dryRun?: boolean;
  fetcher?: typeof fetch;
  log?: (message: string) => void;
}

/**
 * The catalog of the repository and its animations. Everything is validated
 * before anything is downloaded or saved.
 */
export async function seed(
  client: Client,
  input: SeedInput,
  { disk, cacheDir, sourceDir, dryRun, fetcher, log }: SeedOptions,
) {
  const keys = parseCatalog(input.catalog).map((entry) => entry.key);
  const lock = parseAnimationLock(input.lock);
  const map = parseAnimationMap(input.map, keys, lock);

  const catalog = await syncCatalog(client, input.catalog, { dryRun });
  const db = drizzle({ client });
  const media = await seedMedia(
    map,
    lock,
    {
      repository: new CatalogMediaRepository(db),
      disk,
      load: animationFiles({ lock, cacheDir, sourceDir, fetcher }),
      log,
    },
    { dryRun },
  );
  if (!dryRun && media.uploaded) {
    await new PlatformAuditRepository(db).record({
      actorOrigin: 'operator',
      action: 'catalog.imported',
      after: { media },
    });
  }
  return { catalog, media };
}
