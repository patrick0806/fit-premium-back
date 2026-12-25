import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  complete,
  historyPath,
  makeYesterday,
  mark,
  SESSIONS,
  setPath,
  start,
  studentWithPlan,
} from './support/sessions';
import { studentSignIn, type Coach } from './support/studentFlow';
import { activeStudent, createCoach } from './support/training';

let api: TestApp;
let ana: Coach;
let bruno: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
  bruno = await createCoach(api, 'bruno@example.com');
});

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
const as = (token: string, method: Method, path: string, body?: object) =>
  api.request(method, path, { token, body });

async function liaTraining() {
  const lia = await studentWithPlan(api, ana);
  const session = await start(api, lia.token, lia.plan.workouts[0].id);
  return { lia, session };
}

describe('isolation of sessions', () => {
  it('hides a session from other students and organizations', async () => {
    const { lia, session } = await liaTraining();
    const bia = await activeStudent(api, ana, 'bia@example.com');
    const caio = await activeStudent(api, bruno, 'caio@example.com');
    const own = `${SESSIONS}/${session.id}`;
    const exerciseId = session.exercises[0].id;
    const set = setPath(session.id, exerciseId, 1);

    for (const { token } of [bia, caio]) {
      const attempts = await Promise.all([
        as(token, 'GET', own),
        as(token, 'PUT', set, {}),
        as(token, 'DELETE', set),
        as(token, 'POST', `${own}/complete`),
        as(token, 'GET', `${own}/exercises/${exerciseId}/media`),
        as(token, 'POST', SESSIONS, {
          workoutId: lia.plan.workouts[0].id,
        }),
      ]);
      expect(attempts.map((r) => r.status)).toEqual(Array(6).fill(404));
      expect(attempts[0].body.code).toBe('session_not_found');
      expect((await as(token, 'GET', SESSIONS)).body.totalElements).toBe(0);
      expect(
        (await as(token, 'GET', `${SESSIONS}/current`)).body.session,
      ).toBeNull();
    }

    const otherStudent = `${historyPath(bia.id)}/${session.id}`;
    expect((await as(ana.token, 'GET', otherStudent)).body.code).toBe(
      'session_not_found',
    );
    for (const path of [
      historyPath(lia.id),
      `${historyPath(lia.id)}/${session.id}`,
    ]) {
      expect((await as(bruno.token, 'GET', path)).status).toBe(404);
      expect((await as(lia.token, 'GET', path)).status).toBe(401);
    }
    expect((await as(ana.token, 'GET', SESSIONS)).status).toBe(401);
    expect(
      await api.query('SELECT * FROM training_session_sets'),
    ).toHaveLength(0);
  });

  it('refuses a suspended student and resumes on the same day', async () => {
    const { lia, session } = await liaTraining();
    await mark(api, lia.token, session, 0, 1);
    const student = `/organization/students/${lia.id}`;
    await as(ana.token, 'POST', `${student}/suspend`);

    expect((await mark(api, lia.token, session, 0, 2)).status).toBe(401);
    const history = (await as(ana.token, 'GET', historyPath(lia.id))).body;
    expect(history.content[0]).toMatchObject({ doneSets: 1 });

    await as(ana.token, 'POST', `${student}/reactivate`);
    const signedIn = await studentSignIn(api, ana);
    expect(signedIn.status).toBe(200);
    const token = signedIn.body.accessToken as string;
    const current = await as(token, 'GET', `${SESSIONS}/current`);
    expect(current.body.session.id).toBe(session.id);
  });

  it('erases every session and record with the student', async () => {
    const { lia, session } = await liaTraining();
    await complete(api, lia.token, session);
    const second = await start(api, lia.token, lia.plan.workouts[1].id);
    await makeYesterday(api, second.id);
    await start(api, lia.token, lia.plan.workouts[0].id);

    const removed = await as(
      ana.token,
      'DELETE',
      `/organization/students/${lia.id}`,
    );
    expect(removed.status).toBeLessThan(300);

    for (const table of [
      'training_sessions',
      'training_session_exercises',
      'training_session_sets',
    ]) {
      expect(await api.query(`SELECT * FROM ${table}`)).toHaveLength(0);
    }
  });
});
