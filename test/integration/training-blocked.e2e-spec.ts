import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { create } from './support/exercises';
import {
  activeStudent,
  assign,
  content,
  createCoach,
  createTemplate,
  OWN_PLAN,
  planPath,
  TEMPLATES,
} from './support/training';
import {
  FREQUENCY,
  frequencyPath,
  historyPath,
  SESSIONS,
  start,
} from './support/sessions';

// Read when the application loads, so set before the imports run.
vi.hoisted(() => {
  process.env.SUBSCRIPTION_ENFORCED_FROM = '2020-01-01T00:00:00Z';
});

let api: TestApp;
beforeAll(async () => {
  api = await createTestApp();
  await api.reset();
});
afterAll(() => api.close());

describe('blocked organization', () => {
  it('loses the training routes of both sides', async () => {
    const coach = await createCoach(api);
    const exercise = await create(api, coach.token);
    const template = await createTemplate(
      api,
      coach.token,
      content(exercise.id),
    );
    const lia = await activeStudent(api, coach);
    const { plan } = await assign(api, coach.token, lia.id, {
      templateId: template.id,
    });
    const session = await start(api, lia.token, plan.workouts[0].id);
    await api.query(
      "UPDATE subscriptions SET trial_ends_at = now() - interval '1 second'",
    );
    const get = (path: string, token: string) =>
      api.request('GET', path, { token });

    expect((await get(TEMPLATES, coach.token)).status).toBe(402);
    expect((await get(planPath(lia.id), coach.token)).status).toBe(402);
    const itemId = plan.workouts[0].exercises[0].id;
    for (const path of [OWN_PLAN, `${OWN_PLAN}/exercises/${itemId}/media`]) {
      const response = await get(path, lia.token);
      expect(response.status).toBe(403);
      expect(response.body.code).toBe('access_unavailable');
    }

    expect((await get(historyPath(lia.id), coach.token)).status).toBe(402);
    expect((await get(frequencyPath(lia.id), coach.token)).status).toBe(402);
    expect((await get(FREQUENCY, lia.token)).body.code).toBe(
      'access_unavailable',
    );
    const own = `${SESSIONS}/${session.id}`;
    const set = `${own}/exercises/${session.exercises[0].id}/sets/1`;
    for (const [method, path, body] of [
      ['POST', SESSIONS, { workoutId: plan.workouts[0].id }],
      ['GET', `${SESSIONS}/current`],
      ['GET', own],
      ['PUT', set, {}],
      ['POST', `${own}/complete`],
    ] as const) {
      const response = await api.request(method, path, {
        token: lia.token,
        body,
      });
      expect(response.body.code).toBe('access_unavailable');
    }
  });
});
