import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  BASE,
  body,
  create,
  seedGlobal,
  uploadVideo,
} from './support/exercises';

let api: TestApp;
let token: string;
beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  token = (await api.createOwner()).token;
});
afterAll(() => api.close());

const list = async (query = '', as = token) => {
  const response = await api.request('GET', `${BASE}?${query}`, { token: as });
  expect(response.status).toBe(200);
  return response.body;
};
const names = async (query = '') =>
  (await list(query)).content.map((e: { name: string }) => e.name);

describe('library', () => {
  it('searches both origins ignoring case and accents, by name', async () => {
    await seedGlobal(api, 'Agachamento livre', 'agachamento-livre');
    await seedGlobal(api, 'Remada', 'remada');
    await create(api, token);

    const result = await list('search=AGACHA');

    expect(
      result.content.map((e: { name: string; scope: string }) => [
        e.name,
        e.scope,
      ]),
    ).toEqual([
      ['Agachamento búlgaro', 'OWN'],
      ['Agachamento livre', 'GLOBAL'],
    ]);
    expect(await names('search=bulgaro')).toEqual(['Agachamento búlgaro']);
    expect(await names('search=BÚLG')).toEqual(['Agachamento búlgaro']);
  });

  it('reads % and _ as themselves', async () => {
    await create(api, token, { name: 'Rosca 100% concentrada' });
    await create(api, token, { name: 'Rosca_alta' });
    await create(api, token, { name: 'Rosca direta' });

    expect(await names('search=%25')).toEqual(['Rosca 100% concentrada']);
    expect(await names('search=_')).toEqual(['Rosca_alta']);
  });

  it('combines origin, group and category', async () => {
    await seedGlobal(api, 'Global', 'global');
    await create(api, token, {
      name: 'Coice',
      muscleGroup: 'GLUTES',
      category: 'MACHINE',
    });
    await create(api, token, { name: 'Ponte', muscleGroup: 'GLUTES' });

    expect(
      await names('scope=OWN&muscleGroup=GLUTES&category=MACHINE'),
    ).toEqual(['Coice']);
    expect(await names('scope=GLOBAL')).toEqual(['Global']);
  });

  it('pages repeated names without repeating or skipping', async () => {
    for (let i = 0; i < 7; i++) await create(api, token);

    const ids: string[] = [];
    for (let page = 1; page <= 3; page++) {
      const result = await list(`pageSize=3&page=${page}`);
      expect(result).toMatchObject({ totalElements: 7, totalPages: 3 });
      ids.push(...result.content.map((e: { id: string }) => e.id));
    }

    expect(new Set(ids).size).toBe(7);
  });

  it('creates, edits keeping line breaks and deletes', async () => {
    const created = await create(api, token);

    const edited = await api.request('PUT', `${BASE}/${created.id}`, {
      token,
      body: body({ instructions: 'um\ndois' }),
    });
    const removed = await api.request('DELETE', `${BASE}/${created.id}`, {
      token,
    });
    const gone = await api.request('GET', `${BASE}/${created.id}`, { token });

    expect(edited.body.instructions).toBe('um\ndois');
    expect(removed.status).toBe(204);
    expect(gone.status).toBe(404);
  });

  it('points at the invalid fields', async () => {
    const response = await api.request('POST', BASE, {
      token,
      body: { name: '', muscleGroup: 'LEGS' },
    });

    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain('muscleGroup');
    expect(JSON.stringify(response.body)).toContain('category');
  });

  it('copies a catalog exercise into an independent one', async () => {
    const id = await seedGlobal(api, 'Agachamento livre', 'agachamento-livre');

    const copy = await api.request('POST', `${BASE}/${id}/copy`, { token });
    await api.request('PUT', `${BASE}/${copy.body.id}`, {
      token,
      body: body({ name: 'Meu', instructions: 'Novo' }),
    });
    const again = await api.request('POST', `${BASE}/${copy.body.id}/copy`, {
      token,
    });
    const original = await api.request('GET', `${BASE}/${id}`, { token });
    await api.query('DELETE FROM exercises WHERE id = $1', [id]);
    const kept = await api.request('GET', `${BASE}/${copy.body.id}`, { token });

    expect(copy.status).toBe(201);
    expect(copy.body).toMatchObject({ scope: 'OWN', instructions: 'Original' });
    expect(again.body.code).toBe('exercise_not_global');
    expect(original.body.instructions).toBe('Original');
    expect(kept.body.instructions).toBe('Novo');
  });

  it('refuses to change the catalog', async () => {
    const id = await seedGlobal(api, 'Global', 'global');

    for (const [method, payload] of [
      ['PUT', body()],
      ['DELETE', undefined],
    ] as const) {
      const response = await api.request(method, `${BASE}/${id}`, {
        token,
        body: payload,
      });

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('exercise_read_only');
    }
  });
});

describe('isolation', () => {
  it('hides the exercises and files of another organization', async () => {
    const other = (await api.createOwner({ email: 'bia@example.com' })).token;
    const theirs = await create(api, other);
    const { id: media } = await uploadVideo(api, other);

    for (const [method, path, payload] of [
      ['GET', `${BASE}/${theirs.id}`],
      ['PUT', `${BASE}/${theirs.id}`, body()],
      ['DELETE', `${BASE}/${theirs.id}`],
      ['POST', `${BASE}/${theirs.id}/copy`],
    ] as const) {
      const response = await api.request(method, path, {
        token,
        body: payload,
      });
      expect(response.status, `${method} ${path}`).toBe(404);
    }
    for (const [method, path, payload] of [
      ['GET', `${BASE}/media/${media}/url`],
      ['POST', `${BASE}/media/${media}/complete`],
      ['POST', BASE, body({ mediaId: media })],
    ] as const) {
      const response = await api.request(method, path, {
        token,
        body: payload,
      });
      expect(response.body.code, `${method} ${path}`).toBe('media_not_found');
    }
    expect((await list()).totalElements).toBe(0);
    expect((await list('', other)).totalElements).toBe(1);
  });

  it('asks for a session', async () => {
    expect((await api.request('GET', BASE)).status).toBe(401);
  });
});

describe('unused files', () => {
  const age = () =>
    api.query(
      "UPDATE exercise_media SET created_at = now() - interval '25 hours'",
    );
  const stored = async () =>
    (await api.query<{ id: string }>('SELECT id FROM exercise_media')).map(
      (row) => row.id,
    );

  it('are removed on the next upload, never one in use', async () => {
    const used = await uploadVideo(api, token);
    const unused = await uploadVideo(api, token);
    const exercise = await create(api, token, { mediaId: used.id });
    await age();

    const next = await uploadVideo(api, token);

    expect((await stored()).sort()).toEqual([used.id, next.id].sort());
    const read = await api.signed('GET', exercise.media.url);
    expect(read.status).toBe(200);
    const url = await api.request('GET', `${BASE}/media/${unused.id}/url`, {
      token,
    });
    expect(url.body.code).toBe('media_not_found');
  });

  it('keeps the one shared with a copy', async () => {
    const id = await seedGlobal(api, 'Global', 'global');
    const { id: media } = await uploadVideo(api, token);
    const first = await create(api, token, { mediaId: media });
    await create(api, token, { mediaId: media });
    await api.request('DELETE', `${BASE}/${first.id}`, { token });
    await age();

    await uploadVideo(api, token);

    expect(await stored()).toContain(media);
    expect(id).toBeDefined();
  });
});
