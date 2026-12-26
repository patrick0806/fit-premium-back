import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  complete,
  mark,
  SESSIONS,
  start,
  studentWithPlan,
} from './support/sessions';
import type { Coach } from './support/studentFlow';
import { createCoach } from './support/training';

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

const get = (path: string, token: string) =>
  api.request('GET', path, { token });

async function train(token: string, workoutId: string, loadKg: number) {
  const session = await start(api, token, workoutId);
  await mark(api, token, session, 0, 1, { loadKg, reps: 10 });
  return complete(api, token, session);
}

describe('student progress', () => {
  it('sums the own completed sessions and nothing else', async () => {
    const lia = await studentWithPlan(api, ana);
    const rui = await studentWithPlan(api, bruno, { email: 'rui@example.com' });
    await train(lia.token, lia.plan.workouts[0].id, 60);
    await train(rui.token, rui.plan.workouts[0].id, 200);

    const { status, body } = await get('/student/progress', lia.token);

    expect(status).toBe(200);
    expect(body.totals).toMatchObject({ completed: 1, volumeKg: 600 });
    expect(body.records).toMatchObject([{ loadKg: 60, reps: 10 }]);
    expect(body.streak.week.done).toBe(1);
    expect(body.trainedDays).toHaveLength(1);

    const history = await get(SESSIONS, lia.token);
    expect(history.body.content[0]).toMatchObject({
      volumeKg: 600,
      doneSets: 2,
      totalSets: 6,
    });
    expect(history.body.content[0].exercises).toHaveLength(2);
    expect(history.body.content[0].exercises[1]).toMatchObject({
      doneSets: 1,
      loadKg: null,
    });
  });

  it('refuses the personal and unknown ranges', async () => {
    const lia = await studentWithPlan(api, ana);
    expect((await get('/student/progress', ana.token)).status).toBe(401);
    const bad = await get('/student/progress?range=7', lia.token);
    expect(bad.status).toBe(400);
  });
});
