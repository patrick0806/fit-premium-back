import { Logger, type LoggerService } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { create, uploadVideo } from './support/exercises';
import {
  activeStudent,
  assign,
  content,
  createCoach,
  createTemplate,
  editable,
  OWN_PLAN,
  planPath,
  TEMPLATES,
} from './support/training';
import type { Coach } from './support/studentFlow';

let api: TestApp;
let ana: Coach;
let bruno: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
const as = (token: string, method: Method, path: string, body?: object) =>
  api.request(method, path, { token, body });

/** Ana with a template, two students with a video plan; Bruno with his own. */
async function setUp() {
  const video = await uploadVideo(api, ana.token);
  const exercise = await create(api, ana.token, {
    mediaId: video.id,
    name: 'Exercicio-secreto',
  });
  const template = await createTemplate(api, ana.token, content(exercise.id));
  const lia = await activeStudent(api, ana);
  const bia = await activeStudent(api, ana, 'bia@example.com');
  const liaPlan = await assign(api, ana.token, lia.id, {
    templateId: template.id,
  });
  await assign(api, ana.token, bia.id, { templateId: template.id });
  return {
    exercise,
    template,
    lia,
    bia,
    plan: liaPlan.plan,
    itemId: liaPlan.plan.workouts[0].exercises[0].id as string,
  };
}
const mediaOf = (itemId: string) => `${OWN_PLAN}/exercises/${itemId}/media`;

beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
  bruno = await createCoach(api, 'bruno@example.com');
});

describe('isolation', () => {
  it('hides templates, students and exercises of another organization', async () => {
    const { template, lia, plan, exercise } = await setUp();
    const own = await create(api, bruno.token);
    const theirs = await activeStudent(api, bruno, 'caio@example.com');
    const t = `${TEMPLATES}/${template.id}`;
    const p = planPath(lia.id);
    const update = { ...editable(plan), weeklyFrequency: 3 };

    const attempts = await Promise.all([
      as(bruno.token, 'GET', t),
      as(bruno.token, 'PUT', t, editable(template)),
      as(bruno.token, 'DELETE', t),
      as(bruno.token, 'GET', p),
      as(bruno.token, 'POST', p, { weeklyFrequency: 3, ...content(own.id) }),
      as(bruno.token, 'PUT', p, update),
      as(bruno.token, 'DELETE', p),
      as(bruno.token, 'POST', planPath(theirs.id), {
        weeklyFrequency: 3,
        templateId: template.id,
      }),
      as(bruno.token, 'POST', TEMPLATES, content(exercise.id)),
    ]);

    expect(attempts.map((r) => r.status)).toEqual(Array(9).fill(404));
    expect((await as(ana.token, 'GET', t)).body).toEqual(template);
    expect((await as(ana.token, 'GET', p)).body.plan).toEqual(plan);
    expect((await as(bruno.token, 'GET', TEMPLATES)).body.totalElements).toBe(0);
  });

  it('gives a student only the files of the own plan', async () => {
    const { lia, bia, itemId } = await setUp();
    const stranger = await activeStudent(api, bruno, 'caio@example.com');

    expect((await as(lia.token, 'GET', mediaOf(itemId))).status).toBe(200);
    for (const token of [bia.token, stranger.token]) {
      const response = await as(token, 'GET', mediaOf(itemId));
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('media_not_found');
    }
  });

  it('keeps student and owner tokens on their own side', async () => {
    const { lia, itemId } = await setUp();

    for (const path of [OWN_PLAN, mediaOf(itemId)]) {
      expect((await as(ana.token, 'GET', path)).status).toBe(401);
    }
    for (const path of [TEMPLATES, planPath(lia.id)]) {
      expect((await as(lia.token, 'GET', path)).status).toBe(401);
    }
  });

  it('refuses a suspended student and keeps the plan', async () => {
    const { lia, itemId } = await setUp();
    await as(ana.token, 'POST', `/organization/students/${lia.id}/suspend`);

    expect((await as(lia.token, 'GET', OWN_PLAN)).status).toBeGreaterThanOrEqual(
      401,
    );
    expect(
      (await as(lia.token, 'GET', mediaOf(itemId))).status,
    ).toBeGreaterThanOrEqual(401);
    expect((await as(ana.token, 'GET', planPath(lia.id))).body.plan).not.toBeNull();
  });
});

describe('logs', () => {
  it('never contain the content of a plan or a signed address', async () => {
    const lines: string[] = [];
    const record = (...parts: unknown[]) => void lines.push(JSON.stringify(parts));
    const capture: LoggerService = {
      log: record,
      error: record,
      warn: record,
      debug: record,
      verbose: record,
      fatal: record,
    };
    Logger.overrideLogger(capture);
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation(record);
    }

    const { lia, itemId, template, plan } = await setUp();
    await as(lia.token, 'GET', OWN_PLAN);
    const media = await as(lia.token, 'GET', mediaOf(itemId));
    await api.signed('GET', media.body.url);
    await as(ana.token, 'PUT', `${TEMPLATES}/${template.id}`, {
      ...editable(template),
      name: '',
    });
    await as(ana.token, 'PUT', planPath(lia.id), {
      ...editable(plan),
      revision: template.id,
      weeklyFrequency: 3,
    });
    vi.restoreAllMocks();

    const text = lines.join('\n');
    expect(lines.length).toBeGreaterThan(0);
    const signature = new URL(media.body.url).search.slice(1).split('&');
    for (const secret of ['Exercicio-secreto', 'Hipertrofia', ...signature]) {
      expect(text).not.toContain(secret);
    }
  });
});
