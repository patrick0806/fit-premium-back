import pg from 'pg';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { syncCatalog } from '../../src/modules/exercises/catalog/catalogSync';
import { assertTestDatabase } from './support/testDatabase';

const file = JSON.parse(
  readFileSync(
    new URL('../../catalog/exercises.json', import.meta.url),
    'utf8',
  ),
) as { key: string; name: string }[];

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
beforeEach(() =>
  client.query('TRUNCATE exercises, exercise_media, organizations CASCADE'),
);
afterAll(async () => {
  await client.query('TRUNCATE exercises, organizations CASCADE');
  await client.end();
});

const rows = async (where = 'true') =>
  (
    await client.query(
      `SELECT * FROM exercises WHERE ${where} ORDER BY catalog_key, name`,
    )
  ).rows;

/** An organization with a copy of a catalog exercise and one of its own. */
async function withOrganization() {
  const { rows: created } = await client.query(
    `INSERT INTO organizations (name) VALUES ('Org') RETURNING id`,
  );
  await client.query(
    `INSERT INTO exercises (organization_id, name, muscle_group, category)
     VALUES ($1, $2, 'CHEST', 'MACHINE'), ($1, 'Meu', 'CORE', 'CARDIO')`,
    [created[0].id, file[0].name],
  );
}

describe('catalog sync', () => {
  it('loads everything the first time and nothing again', async () => {
    const first = await syncCatalog(client, file);
    const loaded = await rows();
    const second = await syncCatalog(client, file);

    expect(first).toEqual({ created: file.length, updated: 0, removed: 0 });
    expect(second).toEqual({ created: 0, updated: 0, removed: 0 });
    expect(await rows()).toEqual(loaded);
    expect(loaded.every((row) => row.organization_id === null)).toBe(true);
  });

  it('simulates without saving', async () => {
    const totals = await syncCatalog(client, file, { dryRun: true });

    expect(totals.created).toBe(file.length);
    expect(await rows()).toEqual([]);
  });

  it('renames in place and removes what left the file', async () => {
    await syncCatalog(client, file);
    await withOrganization();
    const own = await rows('organization_id IS NOT NULL');
    const [before] = await rows(`catalog_key = '${file[1].key}'`);
    const changed = [{ ...file[1], name: 'Outro nome' }, ...file.slice(2)];

    const totals = await syncCatalog(client, changed);

    expect(totals).toEqual({ created: 0, updated: 1, removed: 1 });
    const [after] = await rows(`catalog_key = '${file[1].key}'`);
    expect(after).toMatchObject({ id: before.id, name: 'Outro nome' });
    expect(await rows(`catalog_key = '${file[0].key}'`)).toEqual([]);
    expect(await rows('organization_id IS NOT NULL')).toEqual(own);
  });

  it('keeps global exercises that have no key', async () => {
    await client.query(
      `INSERT INTO exercises (name, muscle_group, category)
       VALUES ('Do admin', 'CHEST', 'MACHINE')`,
    );

    await syncCatalog(client, file);

    expect(await rows(`name = 'Do admin'`)).toHaveLength(1);
  });

  it.each([
    ['empty', []],
    ['repeated', [file[0], file[0]]],
    ['invalid', [{ ...file[0], category: 'OTHER' }]],
  ])('changes nothing with an %s file', async (_, input) => {
    await syncCatalog(client, file.slice(0, 3));
    const before = await rows();

    await expect(syncCatalog(client, input)).rejects.toThrow('Invalid catalog');
    expect(await rows()).toEqual(before);
  });

  it('refuses a catalog key on an exercise of an organization', async () => {
    await withOrganization();

    await expect(
      client.query(
        `UPDATE exercises SET catalog_key = 'x' WHERE name = 'Meu'`,
      ),
    ).rejects.toThrow('exercises_catalog_key_is_global');
  });
});
