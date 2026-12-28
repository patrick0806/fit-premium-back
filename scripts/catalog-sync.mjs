/**
 * Applies `catalog/exercises.json` to the database. Needs the build (`dist`).
 *   pnpm run catalog:sync [--dry-run]
 */
import 'dotenv/config';

import { readFile } from 'node:fs/promises';
import pg from 'pg';

const dryRun = process.argv.includes('--dry-run');
const unknown = process.argv.slice(2).filter((a) => !['--', '--dry-run'].includes(a));
if (unknown.length) {
  throw new Error(`Unknown argument: ${unknown.join(' ')}`);
}
if (!process.env.DATABASE_USER || !process.env.DATABASE_NAME) {
  throw new Error(
    'DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_NAME must be configured before syncing the catalog.',
  );
}

const { syncCatalog } = await import(
  '../dist/modules/exercises/catalog/catalogSync.js'
);
const file = JSON.parse(
  await readFile(new URL('../catalog/exercises.json', import.meta.url), 'utf8'),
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
  const totals = await syncCatalog(client, file, { dryRun });
  console.log(
    `${dryRun ? 'Dry run, nothing saved. ' : ''}Created: ${totals.created}, updated: ${totals.updated}, unchanged: ${totals.unchanged}, ` +
      `ignored (edited): ${totals.skippedEdited}, ignored (removed): ${totals.skippedRemoved}.`,
  );
} finally {
  await client.end();
}
