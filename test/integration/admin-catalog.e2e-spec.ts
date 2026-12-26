import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { enrollAdmin } from './support/admin';
import { createTestApp, type TestApp } from './support/app';
import { BASE, body, create } from './support/exercises';
import { createCoach } from './support/studentFlow';
import { activeStudent, assign, content, planPath } from './support/training';

let api: TestApp;
let admin: string;
let coach: Awaited<ReturnType<typeof createCoach>>;

beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  coach = await createCoach(api);
  ({ token: admin } = await enrollAdmin(api));
});
afterAll(() => api.close());

const CATALOG = '/admin/exercises';
const call = (method: string, path: string, data?: object, token = admin) =>
  api.request(method as 'GET', `${CATALOG}${path}`, { token, body: data });
const item = (key: string, extra: object = {}) => ({
  key,
  name: key,
  muscleGroup: 'CHEST',
  category: 'MACHINE',
  ...extra,
});
const actions = async () =>
  (
    await api.query<{ action: string }>(
      `SELECT action FROM platform_audit_events
       WHERE action LIKE 'catalog.%' ORDER BY created_at`,
    )
  ).map((row) => row.action);

describe('global exercise catalog of the administrator', () => {
  it('creates, edits and removes, reaching every organization', async () => {
    const created = await call('POST', '', body({ name: 'Supino Reto' }));
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ scope: 'GLOBAL', media: null });
    const { id } = created.body;

    const seen = await api.request('GET', `${BASE}/${id}`, {
      token: coach.token,
    });
    expect(seen.body.name).toBe('Supino Reto');
    expect((await call('GET', '?search=supino')).body.totalElements).toBe(1);

    const edited = await call('PUT', `/${id}`, body({ name: 'Supino' }));
    expect(edited.body.name).toBe('Supino');

    expect((await call('DELETE', `/${id}`)).status).toBe(204);
    expect((await call('GET', `/${id}`)).status).toBe(404);
    await expect(
      api.query('SELECT key FROM catalog_removed_keys'),
    ).resolves.toEqual([{ key: 'supino-reto' }]);
    expect(await actions()).toEqual([
      'catalog.exercise_created',
      'catalog.exercise_updated',
      'catalog.exercise_removed',
    ]);
  });

  it('leaves copies and plans as they were', async () => {
    const source = (await call('POST', '', body({ name: 'Remada' }))).body;
    const copy = await api.request('POST', `${BASE}/${source.id}/copy`, {
      token: coach.token,
    });
    const student = await activeStudent(api, coach);
    await assign(api, coach.token, student.id, content(source.id));
    const plan = async () =>
      (await api.request('GET', planPath(student.id), { token: coach.token }))
        .body;
    const before = await plan();

    await call('PUT', `/${source.id}`, body({ name: 'Outra' }));
    await call('DELETE', `/${source.id}`);

    const names = (value: any) =>
      value.plan.workouts.map((w: any) => w.exercises.map((e: any) => e.name));
    expect(names(await plan())).toEqual(names(before));
    const kept = await api.request('GET', `${BASE}/${copy.body.id}`, {
      token: coach.token,
    });
    expect(kept.body.name).toContain('Remada');
  });

  it('never reaches an exercise of an organization', async () => {
    const own = await create(api, coach.token);

    expect((await call('GET', '')).body.totalElements).toBe(0);
    expect((await call('GET', `/${own.id}`)).status).toBe(404);
    expect((await call('PUT', `/${own.id}`, body())).status).toBe(404);
    expect((await call('DELETE', `/${own.id}`)).status).toBe(404);
  });

  it('refuses a personal, a student and an administrator without MFA', async () => {
    const student = await activeStudent(api, coach);

    for (const token of [coach.token, student.token]) {
      for (const [method, path, data] of [
        ['GET', ''],
        ['POST', '', body()],
        [
          'POST',
          '/import',
          { items: [item('a')], fingerprint: 'f'.repeat(64) },
        ],
        ['POST', '/media/uploads', { contentType: 'video/mp4', size: 16 }],
      ] as const) {
        expect([401, 403]).toContain(
          (await call(method, path, data, token)).status,
        );
      }
    }
    expect((await api.request('GET', CATALOG)).status).toBe(401);
    expect(await actions()).toEqual([]);
  });

  it('previews without saving and imports what was shown', async () => {
    await call('POST', '', body({ name: 'Editado aqui' }));
    const items = [item('supino'), item('editado-aqui'), item('remada')];

    const preview = await call('POST', '/import/preview', { items });
    expect(preview.status).toBe(200);
    expect(preview.body.totals).toMatchObject({
      created: 2,
      skippedEdited: 1,
    });
    expect((await call('GET', '')).body.totalElements).toBe(1);

    const { fingerprint } = preview.body;
    const done = await call('POST', '/import', { items, fingerprint });
    expect(done.body.totals).toEqual(preview.body.totals);
    expect((await call('GET', '')).body.totalElements).toBe(3);
    expect((await actions()).at(-1)).toBe('catalog.imported');
  });

  it('asks for a new preview after the catalog changed', async () => {
    const items = [item('supino')];
    const preview = await call('POST', '/import/preview', { items });
    await call('POST', '', body({ name: 'Supino' }));

    const refused = await call('POST', '/import', {
      items,
      fingerprint: preview.body.fingerprint,
    });

    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('catalog_changed');
    expect((await call('GET', '')).body.totalElements).toBe(1);
  });

  it('refuses an invalid or too big file, saving nothing', async () => {
    const invalid = await call('POST', '/import/preview', {
      items: [item('a'), item('b', { category: 'NOPE' })],
    });
    expect(invalid.status).toBe(422);
    expect(invalid.body.code).toBe('catalog_invalid');
    expect(JSON.stringify(invalid.body)).toContain('item 2 (b), category');

    const many = Array.from({ length: 2001 }, (_, n) => item(`i-${n}`));
    expect(
      (await call('POST', '/import/preview', { items: many })).status,
    ).toBe(400);
    const heavy = [item('a', { instructions: 'x'.repeat(1_100_000) })];
    expect(
      (await call('POST', '/import/preview', { items: heavy })).status,
    ).toBe(413);
    expect((await call('GET', '')).body.totalElements).toBe(0);
  });
});
