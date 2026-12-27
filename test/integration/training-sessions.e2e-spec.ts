import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { authorize, mp4, uploadVideo } from './support/exercises';
import {
  complete,
  finish,
  historyPath,
  makeYesterday,
  mark,
  planPath,
  SESSIONS,
  setPath,
  start,
  studentWithPlan,
} from './support/sessions';
import type { Coach } from './support/studentFlow';
import { createCoach, editable, OWN_PLAN } from './support/training';

let api: TestApp;
let ana: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
});

const get = (token: string, path: string) =>
  api.request('GET', path, { token });
const suggested = async (token: string) =>
  (await get(token, OWN_PLAN)).body.plan.suggestedWorkoutId;

describe('starting', () => {
  it('keeps the groups from the template to the session', async () => {
    const lia = await studentWithPlan(api, ana);
    const changed = editable(lia.plan);
    const [first, second] = changed.workouts[0].exercises;
    Object.assign(first, { restSeconds: null });
    Object.assign(second, { sets: first.sets, joinedToPrevious: true });
    const saved = await api.request('PUT', planPath(lia.id), {
      token: ana.token,
      body: { ...changed, weeklyFrequency: 3 },
    });
    expect(saved.status).toBe(200);

    const session = await start(api, lia.token, lia.plan.workouts[0].id);

    expect(session.exercises.map((e: any) => e.joinedToPrevious)).toEqual([
      false,
      true,
    ]);
  });

  it('copies the whole workout and keeps it when the plan changes', async () => {
    const lia = await studentWithPlan(api, ana);
    const [a] = lia.plan.workouts;
    const session = await start(api, lia.token, a.id);

    expect(session).toMatchObject({
      status: 'IN_PROGRESS',
      planName: 'Hipertrofia',
      workoutName: 'Pernas',
      workoutPosition: 0,
    });
    expect(session.exercises).toEqual(
      // Where each copy came from is only for the owner's editor.
      a.exercises.map(({ exerciseId: _origin, ...e }: any) => ({
        ...e,
        id: expect.any(String),
        doneSets: [],
        previous: null,
      })),
    );

    const changed = editable(lia.plan);
    changed.workouts[0].exercises[0].sets = 3;
    changed.workouts[0].exercises[0].loadKg = 70;
    await api.request('PUT', planPath(lia.id), {
      token: ana.token,
      body: { ...changed, weeklyFrequency: 3 },
    });
    expect((await get(lia.token, `${SESSIONS}/current`)).body.session).toEqual(
      session,
    );

    // Replaced and then removed: the session goes on until the end.
    await api.request('POST', planPath(lia.id), {
      token: ana.token,
      body: {
        weeklyFrequency: 3,
        replace: true,
        name: 'Outro',
        workouts: [{ exercises: [{ exerciseId: lia.exercise.id, sets: 1, target: 'FAILURE' }] }],
      },
    });
    expect((await mark(api, lia.token, session, 0, 1)).status).toBe(204);
    await api.request('DELETE', planPath(lia.id), { token: ana.token });
    const done = await complete(api, lia.token, session);
    expect(done.status).toBe('COMPLETED');
    expect(done.exercises[0]).toMatchObject({ sets: 4, loadKg: 40.5 });
  });

  it('uses the new prescription in the next session', async () => {
    const lia = await studentWithPlan(api, ana);
    const changed = editable(lia.plan);
    changed.workouts[0].exercises[0].sets = 3;
    await api.request('PUT', planPath(lia.id), {
      token: ana.token,
      body: { ...changed, weeklyFrequency: 3 },
    });

    const session = await start(api, lia.token, lia.plan.workouts[0].id);

    expect(session.exercises[0].sets).toBe(3);
  });

  it('leaves only one session open when asked twice at once', async () => {
    const lia = await studentWithPlan(api, ana);
    const body = { workoutId: lia.plan.workouts[0].id };
    const post = () =>
      api.request('POST', SESSIONS, { token: lia.token, body });

    const answers = await Promise.all([post(), post(), post()]);

    expect(answers.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409, 409]);
    expect(answers.find((r) => r.status === 409)!.body.code).toBe(
      'session_in_progress',
    );
    expect(
      await api.query('SELECT id FROM training_sessions'),
    ).toHaveLength(1);
  });

  it('leaves the open session incomplete only when confirmed', async () => {
    const lia = await studentWithPlan(api, ana);
    const [a, b] = lia.plan.workouts;
    const first = await start(api, lia.token, a.id);

    const removed = await api.request('POST', SESSIONS, {
      token: lia.token,
      body: {
        workoutId: '00000000-0000-4000-8000-000000000000',
        abandonSessionId: first.id,
      },
    });
    expect(removed.status).toBe(404);
    expect(removed.body.code).toBe('workout_not_found');
    expect(
      (await get(lia.token, `${SESSIONS}/current`)).body.session.id,
    ).toBe(first.id);

    const second = await start(api, lia.token, b.id, first.id);
    const page = (await get(lia.token, SESSIONS)).body;
    expect(page.content.map((s: any) => [s.id, s.status])).toEqual([
      [second.id, 'IN_PROGRESS'],
      [first.id, 'INCOMPLETE'],
    ]);
  });
});

describe('sets and completion', () => {
  it('stores each set once, with what was informed', async () => {
    const lia = await studentWithPlan(api, ana);
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    const values = { loadKg: 62.5, reps: 8 };

    await mark(api, lia.token, session, 0, 1, values);
    const [{ done_at: first }] = await api.query(
      'SELECT done_at FROM training_session_sets',
    );
    await mark(api, lia.token, session, 0, 1, values);
    await mark(api, lia.token, session, 0, 2);
    const rows = await api.query(
      'SELECT set_number, done_at FROM training_session_sets ORDER BY set_number',
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].done_at).toEqual(first);

    const read = (await get(lia.token, `${SESSIONS}/${session.id}`)).body;
    expect(read.exercises[0].doneSets).toEqual([
      { number: 1, ...values },
      { number: 2, loadKg: null, reps: null },
    ]);
    expect(read.exercises[0].loadKg).toBe(40.5);

    const path = setPath(session.id, session.exercises[0].id, 2);
    for (let i = 0; i < 2; i++) {
      const removed = await api.request('DELETE', path, { token: lia.token });
      expect(removed.status).toBe(204);
    }
    expect((await mark(api, lia.token, session, 0, 5)).body.code).toBe(
      'set_not_found',
    );
    expect(
      (await mark(api, lia.token, session, 0, 1, { loadKg: -1 })).status,
    ).toBe(400);
  });

  it('completes only with the last set, and accepts nothing after', async () => {
    const lia = await studentWithPlan(api, ana);
    const session = await start(api, lia.token, lia.plan.workouts[0].id);

    expect((await finish(api, lia.token, session.id)).body.code).toBe(
      'last_set_pending',
    );
    await complete(api, lia.token, session);
    expect((await finish(api, lia.token, session.id)).status).toBe(200);
    const late = await mark(api, lia.token, session, 0, 1);
    expect(late.body.code).toBe('session_closed');
    expect(
      (await get(lia.token, `${SESSIONS}/current`)).body.session,
    ).toBeNull();
  });

  it('lets no set in while completing', async () => {
    const lia = await studentWithPlan(api, ana);
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    await mark(api, lia.token, session, 1, 2);

    const [late, done] = await Promise.all([
      mark(api, lia.token, session, 0, 1),
      finish(api, lia.token, session.id),
    ]);

    expect(done.status).toBe(200);
    const stored = (await get(lia.token, `${SESSIONS}/${session.id}`)).body;
    // Either it got in before the completion or it was refused.
    expect(stored.exercises[0].doneSets).toHaveLength(
      late.status === 204 ? 1 : 0,
    );
    expect([204, 409]).toContain(late.status);
  });

  it('refuses everything once the day is over', async () => {
    const lia = await studentWithPlan(api, ana);
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    await mark(api, lia.token, session, 1, 2);
    await makeYesterday(api, session.id);

    expect((await mark(api, lia.token, session, 0, 1)).body.code).toBe(
      'session_closed',
    );
    expect((await finish(api, lia.token, session.id)).body.code).toBe(
      'session_closed',
    );
    expect(
      (await get(lia.token, `${SESSIONS}/current`)).body.session,
    ).toBeNull();
    const page = (await get(lia.token, SESSIONS)).body;
    expect(page.content[0]).toMatchObject({ status: 'INCOMPLETE', doneSets: 1 });
    expect(await suggested(lia.token)).toBe(lia.plan.workouts[0].id);
    // Another one can start without confirming anything.
    await start(api, lia.token, lia.plan.workouts[0].id);
  });
});

describe('the last time of each exercise', () => {
  const previousOf = (session: any) => session.exercises[0].previous;

  it('comes from the latest completed session of this student only', async () => {
    const lia = await studentWithPlan(api, ana);
    const bia = await studentWithPlan(api, ana, { email: 'bia@example.com' });
    const bruno = await createCoach(api, 'bruno@example.com');
    const leo = await studentWithPlan(api, bruno);
    const [a] = lia.plan.workouts;
    const done = async (student: typeof lia, loadKg: number) => {
      const workout = student.plan.workouts[0].id;
      const session = await start(api, student.token, workout);
      await mark(api, student.token, session, 0, 2, { loadKg, reps: 8 });
      await complete(api, student.token, session);
    };
    await done(lia, 20);
    await done(lia, 25);
    await done(bia, 90);
    await done(leo, 70);
    // Left behind, it is not a reference.
    const left = await start(api, lia.token, a.id);
    await mark(api, lia.token, left, 0, 2, { loadKg: 99 });
    await makeYesterday(api, left.id);

    const session = await start(api, lia.token, a.id);

    expect(previousOf(session)).toMatchObject({
      sets: [{ number: 2, loadKg: 25, reps: 8 }],
    });
    // The second exercise was only marked: nothing was informed.
    expect(session.exercises[1].previous).toBeNull();
    const read = (await get(lia.token, `${SESSIONS}/current`)).body.session;
    expect(previousOf(read)).toEqual(previousOf(session));
  });
});

describe('history and suggestion', () => {
  it('lists newest first with totals, for both sides', async () => {
    const lia = await studentWithPlan(api, ana);
    const [a, b] = lia.plan.workouts;
    const first = await start(api, lia.token, a.id);
    await mark(api, lia.token, first, 0, 1);
    await complete(api, lia.token, first);
    expect(await suggested(lia.token)).toBe(b.id);
    const second = await start(api, lia.token, b.id);
    await complete(api, lia.token, second);
    expect(await suggested(lia.token)).toBe(a.id);

    const own = (await get(lia.token, `${SESSIONS}?pageSize=1&page=2`)).body;
    expect(own).toMatchObject({ totalElements: 2, totalPages: 2 });
    expect(own.content).toEqual([
      expect.objectContaining({ id: first.id, doneSets: 2, totalSets: 6 }),
    ]);
    const theirs = (await get(ana.token, historyPath(lia.id))).body;
    expect(theirs.content.map((s: any) => s.id)).toEqual([second.id, first.id]);
    expect(
      (await get(ana.token, `${historyPath(lia.id)}/${first.id}`)).body,
    ).toEqual((await get(lia.token, `${SESSIONS}/${first.id}`)).body);
  });
});

describe('files of a session', () => {
  const cleanUp = async () => {
    await api.query(
      "UPDATE exercise_media SET created_at = now() - interval '2 days'",
    );
    // A new upload is what removes the unused ones.
    await authorize(api, ana.token, mp4());
  };
  const stored = (id: string) =>
    api.query('SELECT id FROM exercise_media WHERE id = $1', [id]);

  /** A session that is the only thing still using a video. */
  async function onlyInSession() {
    const video = await uploadVideo(api, ana.token);
    const lia = await studentWithPlan(api, ana, {
      exercise: { mediaId: video.id },
    });
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    await api.request('DELETE', planPath(lia.id), { token: ana.token });
    await api.request('DELETE', `/organization/exercises/${lia.exercise.id}`, {
      token: ana.token,
    });
    const media = `${SESSIONS}/${session.id}/exercises/${session.exercises[0].id}/media`;
    return { video, lia, session, media };
  }

  it('keeps and serves it while the session is open', async () => {
    const { video, lia, session, media } = await onlyInSession();
    await cleanUp();

    expect(await stored(video.id)).toHaveLength(1);
    const address = await get(lia.token, media);
    expect(address.status).toBe(200);
    expect((await api.signed('GET', address.body.url)).status).toBe(200);

    await complete(api, lia.token, session);
    expect((await get(lia.token, media)).body.code).toBe('media_not_found');
    await cleanUp();
    expect(await stored(video.id)).toHaveLength(0);
    const detail = (await get(lia.token, `${SESSIONS}/${session.id}`)).body;
    expect(detail.exercises[0]).toMatchObject({ hasFile: false, sets: 4 });
  });

  it('releases it when the day of the session is over', async () => {
    const { video, session } = await onlyInSession();
    await makeYesterday(api, session.id);
    await cleanUp();

    expect(await stored(video.id)).toHaveLength(0);
    expect(
      await api.query('SELECT status FROM training_sessions'),
    ).toEqual([{ status: 'INCOMPLETE' }]);
  });
});

describe('feedback after the workout', () => {
  it('is saved by the student and read by the personal only', async () => {
    const lia = await studentWithPlan(api, ana);
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    const path = `${SESSIONS}/${session.id}/feedback`;
    const send = (token: string, body: object) =>
      api.request('PUT', path, { token, body });

    expect((await send(lia.token, { effort: 3 })).body.code).toBe(
      'session_not_completed',
    );
    await complete(api, lia.token, session);
    expect((await send(lia.token, {})).status).toBe(400);
    expect((await send(ana.token, { effort: 3 })).status).toBeGreaterThan(400);

    expect(
      (await send(lia.token, { effort: 4, comment: 'Pesado' })).status,
    ).toBe(204);
    const seen = await get(
      ana.token,
      `${historyPath(lia.id)}/${session.id}`,
    );
    expect(seen.body.feedback).toEqual({ effort: 4, comment: 'Pesado' });
    const overview = await get(ana.token, '/organization/overview');
    expect(overview.body.recentSessions[0].hasFeedback).toBe(true);

    const other = await createCoach(api, 'bia@example.test');
    expect(
      (await get(other.token, `${historyPath(lia.id)}/${session.id}`)).status,
    ).toBe(404);
  });
});
