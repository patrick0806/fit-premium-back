import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { enrollAdmin } from './support/admin';
import { createTestApp, type TestApp } from './support/app';
import { BASE, body, mp4, send } from './support/exercises';
import { createCoach } from './support/studentFlow';
import { activeStudent, assign, content } from './support/training';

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

const call = (
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  data?: object,
) =>
  api.request(method, `/admin/exercises${path}`, { token: admin, body: data });

async function uploadGlobal(file = mp4()) {
  const authorized = await call('POST', '/media/uploads', {
    contentType: 'video/mp4',
    size: file.length,
  });
  expect(authorized.status).toBe(201);
  const { id, upload } = authorized.body;
  expect((await send(api, upload, file)).status).toBe(200);
  expect((await call('POST', `/media/${id}/complete`)).status).toBe(200);
  return id as string;
}

const createWith = async (name: string, mediaId: string) => {
  const created = await call('POST', '', body({ name, mediaId }));
  expect(created.status).toBe(201);
  return created.body;
};
const age = () =>
  api.query(`UPDATE exercise_media SET created_at = now() - interval '2 days'`);
const mediaIds = async () =>
  (
    await api.query<{ id: string }>('SELECT id FROM exercise_media ORDER BY id')
  ).map((row) => row.id);

describe('files of the global catalog', () => {
  it('are verified and seen by every organization, without its quota', async () => {
    const mediaId = await uploadGlobal();
    const exercise = await createWith('Com vídeo', mediaId);
    expect(exercise.media).toMatchObject({ id: mediaId });

    const seen = await api.request('GET', `${BASE}/${exercise.id}`, {
      token: coach.token,
    });
    expect(seen.body.media.url).toBeTruthy();
    expect((await call('GET', `/media/${mediaId}/url`)).status).toBe(200);
  });

  it('are not usable unverified, nor are files of an organization', async () => {
    const pending = await call('POST', '/media/uploads', {
      contentType: 'video/mp4',
      size: 16,
    });
    const own = await api.request('POST', `${BASE}/media/uploads`, {
      token: coach.token,
      body: { contentType: 'video/mp4', size: 16 },
    });

    for (const mediaId of [pending.body.id, own.body.id]) {
      const refused = await call('POST', '', body({ mediaId }));
      expect(refused.body.code).toBe('media_not_found');
    }
    const url = await call('GET', `/media/${own.body.id}/url`);
    const done = await call('POST', `/media/${own.body.id}/complete`);
    expect([url.body.code, done.body.code]).toEqual([
      'media_not_found',
      'media_not_found',
    ]);
  });

  it('stay while a copy, a plan or an open session of anyone uses them', async () => {
    const [copied, planned, training, unused] = [
      await uploadGlobal(),
      await uploadGlobal(),
      await uploadGlobal(),
      await uploadGlobal(),
    ];
    const toCopy = await createWith('Copiado', copied);
    const toPlan = await createWith('No treino', planned);
    const toTrain = await createWith('Em sessão', training);
    const gone = await createWith('Sem uso', unused);

    await api.request('POST', `${BASE}/${toCopy.id}/copy`, {
      token: coach.token,
    });
    const lia = await activeStudent(api, coach);
    await assign(api, coach.token, lia.id, content(toPlan.id));
    const caio = await activeStudent(api, coach, 'caio@example.com');
    const { plan } = await assign(
      api,
      coach.token,
      caio.id,
      content(toTrain.id),
    );
    const session = await api.request('POST', '/student/training-sessions', {
      token: caio.token,
      body: { workoutId: plan.workouts[0].id },
    });
    expect(session.status).toBe(201);
    // Only the open session holds it now.
    await api.query('DELETE FROM training_exercises WHERE media_id = $1', [
      training,
    ]);

    for (const { id } of [toCopy, toPlan, toTrain, gone]) {
      expect((await call('DELETE', `/${id}`)).status).toBe(204);
    }
    await age();
    const latest = await uploadGlobal();

    expect(await mediaIds()).toEqual(
      [copied, planned, training, latest].sort(),
    );
  });
});
