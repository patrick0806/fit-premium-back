import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { InMemoryDisk } from '@nestjs/storage';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fingerprintOf } from '../../src/modules/exercises/catalog/seed/animationFiles';
import { seed } from '../../src/modules/exercises/catalog/seed/seed';
import { assertTestDatabase } from './support/testDatabase';

const video = Buffer.from('\0\0\0\x18ftypisom', 'latin1');
const entry = (key: string) => ({
  key,
  name: `Exercício ${key}`,
  muscleGroup: 'CORE',
  category: 'BODYWEIGHT',
});
const KEYS = ['animado', 'editado', 'removido', 'com-arquivo', 'sem-animacao'];
const input = {
  catalog: KEYS.map(entry),
  map: KEYS.map((key) => ({
    key,
    nameEn: key,
    animation: key === 'sem-animacao' ? null : `anim-${key}`,
  })),
  lock: {
    repository: 'owner/name',
    commit: 'a'.repeat(40),
    files: Object.fromEntries(
      KEYS.map((key) => [`anim-${key}`, fingerprintOf(video)]),
    ),
  },
};

let client: pg.Client;

beforeAll(async () => {
  assertTestDatabase(process.env.DATABASE_NAME);
  client = new pg.Client({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  await client.connect();
});
const clear = () =>
  client.query(
    'TRUNCATE exercises, exercise_media, catalog_removed_keys, platform_audit_events CASCADE',
  );
beforeEach(clear);
afterAll(async () => {
  await clear();
  await client.end();
});

const options = async () => ({
  disk: new InMemoryDisk(),
  cacheDir: await mkdtemp(join(tmpdir(), 'seed-')),
  fetcher: () => Promise.resolve(new Response(video)),
});

const stored = async () =>
  (
    await client.query(
      `SELECT e.catalog_key AS key, m.is_animation, m.status, m.organization_id
       FROM exercises e LEFT JOIN exercise_media m ON m.id = e.media_id
       ORDER BY e.catalog_key`,
    )
  ).rows;

describe('seed', () => {
  it('loads the catalog with its animations and nothing again', async () => {
    const run = await options();

    const first = await seed(client, input, run);
    const second = await seed(client, input, run);

    expect(first.media).toMatchObject({ uploaded: 4, withoutAnimation: 1 });
    expect(second.media).toMatchObject({ uploaded: 0, skippedHasMedia: 4 });
    expect((await stored())[0]).toEqual({
      key: 'animado',
      is_animation: true,
      status: 'READY',
      organization_id: null,
    });
  });

  it('respects what the administrator did', async () => {
    const run = await options();
    await seed(
      client,
      { ...input, map: input.map.map((i) => ({ ...i, animation: null })) },
      run,
    );
    await client.query(
      `UPDATE exercises SET curated_at = now() WHERE catalog_key = 'editado'`,
    );
    await client.query(`DELETE FROM exercises WHERE catalog_key = 'removido'`);
    await client.query(
      `INSERT INTO catalog_removed_keys (key) VALUES ('removido')`,
    );
    const { rows } = await client.query(
      `INSERT INTO exercise_media (kind, content_type, size, status)
       VALUES ('GIF', 'image/gif', 1, 'READY') RETURNING id`,
    );
    await client.query(
      `UPDATE exercises SET media_id = $1 WHERE catalog_key = 'com-arquivo'`,
      [rows[0].id],
    );

    const { media } = await seed(client, input, run);

    expect(media).toMatchObject({
      uploaded: 1,
      skippedEdited: 1,
      skippedRemoved: 1,
      skippedHasMedia: 1,
    });
    expect((await stored()).map((row) => row.key)).not.toContain('removido');
  });

  it('simulates without saving or downloading', async () => {
    const run = await options();

    const { media } = await seed(client, input, {
      ...run,
      dryRun: true,
      fetcher: () => Promise.reject(new Error('no network in a dry run')),
    });

    expect(media).toMatchObject({ uploaded: 4, failed: 0 });
    expect(await stored()).toEqual([]);
  });
});
