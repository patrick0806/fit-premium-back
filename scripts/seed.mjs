/**
 * Loads the catalog and its animations into the database and the file storage
 * of this environment. Needs the build (`dist`). It can be run again.
 *   pnpm run seed [--dry-run] [--source <folder>]
 * `SEED_CACHE_DIR` changes where the downloads are kept.
 */
import 'dotenv/config';

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const { values } = parseArgs({
  args,
  options: {
    'dry-run': { type: 'boolean', default: false },
    source: { type: 'string' },
  },
});
if (!process.env.DATABASE_USER || !process.env.DATABASE_NAME) {
  throw new Error(
    'DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_NAME must be configured before seeding.',
  );
}

const { seed } = await import('../dist/modules/exercises/catalog/seed/seed.js');
const { createStorageDisk } = await import(
  '../dist/config/storage/storageDisk.factory.js'
);
const json = async (name) =>
  JSON.parse(
    await readFile(new URL(`../catalog/${name}`, import.meta.url), 'utf8'),
  );

const client = new pg.Client({
  host: process.env.DATABASE_HOST ?? 'localhost',
  port: Number(process.env.DATABASE_PORT ?? 5432),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
});
await client.connect();
try {
  const dryRun = values['dry-run'];
  const { catalog, media } = await seed(
    client,
    {
      catalog: await json('exercises.json'),
      map: await json('media.json'),
      lock: await json('animations.lock.json'),
    },
    {
      disk: createStorageDisk((name) => process.env[name]),
      cacheDir: resolve(process.env.SEED_CACHE_DIR ?? '.seed-cache'),
      sourceDir: values.source && resolve(values.source),
      dryRun,
      log: console.log,
    },
  );
  console.log(
    `${dryRun ? 'Dry run, nothing saved. ' : ''}Exercises: ${catalog.created} created, ${catalog.updated} updated, ${catalog.unchanged} unchanged, ` +
      `${catalog.skippedEdited} ignored (edited), ${catalog.skippedRemoved} ignored (removed).`,
  );
  console.log(
    `Animations: ${media.uploaded} sent, ${media.skippedHasMedia} already with a file, ${media.skippedEdited} ignored (edited), ` +
      `${media.skippedRemoved} ignored (removed), ${media.withoutAnimation} exercises without one, ${media.failed} failed.`,
  );
  if (media.failed) process.exitCode = 1;
} finally {
  await client.end();
}
