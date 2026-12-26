import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  BASE,
  create,
  mp4,
  seedGlobal,
  uploadVideo,
} from './support/exercises';
import {
  activeStudent,
  assign,
  content,
  createCoach,
  createTemplate,
  editable,
  item,
  OWN_PLAN,
  planPath,
  TEMPLATES,
} from './support/training';
import { invite, type Coach } from './support/studentFlow';

let api: TestApp;
let coach: Coach;
beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  coach = await createCoach(api);
});
afterAll(() => api.close());

const call = (
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: object,
) => api.request(method, path, { token: coach.token, body });

const frequencies = async (studentId: string) =>
  (
    await api.query<{ value: number | null }>(
      `SELECT weekly_frequency AS value FROM student_training_frequencies
        WHERE student_id = $1 ORDER BY effective_from`,
      [studentId],
    )
  ).map((row) => row.value);

describe('from a template to the student', () => {
  it('assigns, adjusts one, keeps the video of a deleted exercise', async () => {
    const video = await uploadVideo(api, coach.token);
    const exercise = await create(api, coach.token, { mediaId: video.id });
    const template = await createTemplate(api, coach.token, content(exercise.id));
    const lia = await activeStudent(api, coach);
    const bia = await activeStudent(api, coach, 'bia@example.com');

    const first = await assign(api, coach.token, lia.id, {
      templateId: template.id,
    });
    await assign(api, coach.token, bia.id, { templateId: template.id });
    const change = editable(first.plan);
    change.workouts[0].exercises[0].loadKg = 50;
    const saved = await call('PUT', planPath(lia.id), {
      ...change,
      weeklyFrequency: 4,
    });
    expect(saved.status).toBe(200);
    expect((await call('DELETE', `${BASE}/${exercise.id}`)).status).toBe(204);

    const own = await api.request('GET', OWN_PLAN, { token: lia.token });
    expect(own.body.plan).toMatchObject({
      name: 'Hipertrofia',
      weeklyFrequency: 4,
    });
    const [done] = own.body.plan.workouts[0].exercises;
    expect(done).toMatchObject({ loadKg: 50, hasFile: true, sets: 4 });
    // Media older than a day and referenced only by plans survives a cleanup.
    await api.query(
      "UPDATE exercise_media SET created_at = now() - interval '2 days'",
    );
    await uploadVideo(api, coach.token, mp4(5000, 'b'));
    const media = await api.request(
      'GET',
      `${OWN_PLAN}/exercises/${done.id}/media`,
      { token: lia.token },
    );
    expect(media.status).toBe(200);
    expect((await api.signed('GET', media.body.url)).data).toEqual(video.file);

    const other = await call('GET', planPath(bia.id));
    expect(other.body.plan.workouts[0].exercises[0].loadKg).toBe(40.5);
    const model = await call('GET', `${TEMPLATES}/${template.id}`);
    expect(model.body.workouts[0].exercises[0].loadKg).toBe(40.5);
  });

  it('suggests the first workout of the own plan', async () => {
    const exercise = await create(api, coach.token);
    const lia = await activeStudent(api, coach);
    const bia = await activeStudent(api, coach, 'bia@example.com');
    const { plan } = await assign(
      api,
      coach.token,
      lia.id,
      content(exercise.id, ['A', 'B', 'C']),
    );
    await assign(api, coach.token, bia.id, content(exercise.id));
    const suggested = async () =>
      (await api.request('GET', OWN_PLAN, { token: lia.token })).body.plan
        .suggestedWorkoutId;

    expect(await suggested()).toBe(plan.workouts[0].id);
    const change = editable(plan);
    change.workouts.push(change.workouts.shift()!);
    await call('PUT', planPath(lia.id), { ...change, weeklyFrequency: 3 });
    expect(await suggested()).toBe(plan.workouts[1].id);
  });

  it('removes a file once no exercise, template or plan uses it', async () => {
    const video = await uploadVideo(api, coach.token);
    const exercise = await create(api, coach.token, { mediaId: video.id });
    const template = await createTemplate(api, coach.token, content(exercise.id));
    await call('DELETE', `${BASE}/${exercise.id}`);
    const exists = async () =>
      (
        await api.query('SELECT 1 FROM exercise_media WHERE id = $1', [video.id])
      ).length;
    const cleanUp = async () => {
      await api.query(
        "UPDATE exercise_media SET created_at = now() - interval '2 days'",
      );
      await uploadVideo(api, coach.token);
    };

    await cleanUp();
    expect(await exists()).toBe(1);
    await call('DELETE', `${TEMPLATES}/${template.id}`);
    await cleanUp();
    expect(await exists()).toBe(0);
  });
});

describe('saving', () => {
  const setUp = async () => {
    const exercise = await create(api, coach.token);
    const template = await createTemplate(api, coach.token, content(exercise.id));
    return { exercise, template };
  };

  it('keeps ids while reordering, moving and removing', async () => {
    const exercise = await create(api, coach.token);
    const other = await create(api, coach.token);
    const body = content(exercise.id);
    body.workouts[1].exercises = [item(other.id)];
    const template = await createTemplate(api, coach.token, body);
    const [a, b] = template.workouts;
    const change = editable(template);
    change.workouts.reverse();
    change.workouts[0].exercises.push(change.workouts[1].exercises[0]);
    change.workouts[1].exercises = [item(exercise.id) as never];

    const saved = await call('PUT', `${TEMPLATES}/${template.id}`, change);

    expect(saved.status).toBe(200);
    expect(saved.body.workouts.map((w: any) => w.id)).toEqual([b.id, a.id]);
    expect(saved.body.workouts[0].exercises.map((e: any) => e.id)).toEqual([
      b.exercises[0].id,
      a.exercises[0].id,
    ]);
    const only = editable(saved.body);
    only.workouts.pop();
    const shorter = await call('PUT', `${TEMPLATES}/${template.id}`, only);
    expect(shorter.body.workouts).toHaveLength(1);
    expect(
      (await api.query('SELECT 1 FROM training_exercises')).length,
    ).toBe(2);
  });

  it('refuses the same exercise twice in a workout, new or already saved', async () => {
    const { exercise, template } = await setUp();
    const repeated = content(exercise.id);
    repeated.workouts[0].exercises.push(item(exercise.id));
    const created = await call('POST', TEMPLATES, repeated);
    expect(created.status).toBe(400);
    expect(created.body.code).toBe('exercise_repeated');

    const path = `${TEMPLATES}/${template.id}`;
    expect(template.workouts[0].exercises[0].exerciseId).toBe(exercise.id);
    const change = editable(template);
    change.workouts[0].exercises.push(item(exercise.id) as never);
    const saved = await call('PUT', path, change);
    expect(saved.status).toBe(400);
    expect(saved.body.code).toBe('exercise_repeated');
    expect((await call('GET', path)).body).toEqual(template);
  });

  it('keeps the copy when the library changes', async () => {
    const { exercise, template } = await setUp();
    await call('PUT', `${BASE}/${exercise.id}`, {
      name: 'Outro nome',
      muscleGroup: 'BACK',
      category: 'MACHINE',
    });

    const saved = await call(
      'PUT',
      `${TEMPLATES}/${template.id}`,
      editable(template),
    );

    expect(saved.body.workouts[0].exercises[0].name).toBe(exercise.name);
  });

  it('copies a catalog exercise and survives its removal', async () => {
    const global = await seedGlobal(api, 'Global', 'global');
    const template = await createTemplate(api, coach.token, content(global));
    await api.query('DELETE FROM exercises WHERE id = $1', [global]);

    const read = await call('GET', `${TEMPLATES}/${template.id}`);

    expect(read.body.workouts[0].exercises[0].name).toBe('Global');
  });

  it('refuses a stale editor and writes nothing on a refusal', async () => {
    const { template } = await setUp();
    const path = `${TEMPLATES}/${template.id}`;
    await call('PUT', path, { ...editable(template), name: 'Primeira' });

    const stale = await call('PUT', path, editable(template));
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('plan_changed');

    const current = (await call('GET', path)).body;
    const broken = editable(current);
    broken.name = 'Não grava';
    broken.workouts[0].exercises.push(
      item('00000000-0000-4000-8000-000000000000') as never,
    );
    const refused = await call('PUT', path, broken);
    expect(refused.body.code).toBe('exercise_not_found');
    expect((await call('GET', path)).body).toEqual(current);
  });

  it('lets only one of two saves of the same revision through', async () => {
    const { template } = await setUp();
    const path = `${TEMPLATES}/${template.id}`;

    const results = await Promise.all(
      ['A', 'B'].map((name) =>
        call('PUT', path, { ...editable(template), name }),
      ),
    );

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 409]);
  });

  it('lists with counts, searching without accents', async () => {
    const { exercise } = await setUp();
    await createTemplate(
      api,
      coach.token,
      content(exercise.id, ['A'], 'Condicionamento físico'),
    );

    const all = await call('GET', TEMPLATES);
    expect(all.body.content).toMatchObject([
      { name: 'Condicionamento físico', workoutCount: 1, exerciseCount: 1 },
      { name: 'Hipertrofia', workoutCount: 2, exerciseCount: 2 },
    ]);
    const found = await call('GET', `${TEMPLATES}?search=FISICO`);
    expect(found.body.totalElements).toBe(1);
  });

  it('points at the field of an invalid exercise', async () => {
    const { exercise } = await setUp();
    const body = content(exercise.id);
    body.workouts[1].exercises[0] = item(exercise.id, { repsMax: 2 });

    const response = await call('POST', TEMPLATES, body);

    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body.details)).toContain(
      'workouts.1.exercises.0.repsMax',
    );
  });
});

describe('the plan of a student', () => {
  const setUp = async () => {
    const exercise = await create(api, coach.token);
    const template = await createTemplate(api, coach.token, content(exercise.id));
    const { id } = await invite(api, coach);
    return { exercise, template, id };
  };

  it('is assigned to a pending student, replaced only when confirmed', async () => {
    const { exercise, template, id } = await setUp();
    expect((await call('GET', planPath(id))).body).toEqual({
      plan: null,
      weeklyFrequency: null,
    });
    await assign(api, coach.token, id, { templateId: template.id });

    const unconfirmed = await call('POST', planPath(id), {
      weeklyFrequency: 3,
      ...content(exercise.id, ['A'], 'Novo'),
    });
    expect(unconfirmed.body.code).toBe('plan_exists');
    const replaced = await assign(api, coach.token, id, {
      ...content(exercise.id, ['A'], 'Novo'),
      replace: true,
    });

    expect(replaced.plan.name).toBe('Novo');
    expect((await api.query('SELECT 1 FROM training_plans')).length).toBe(2);
    expect(await frequencies(id)).toEqual([3]);
  });

  it('records each change of frequency, including the removal', async () => {
    const { template, id } = await setUp();
    const { plan } = await assign(api, coach.token, id, {
      templateId: template.id,
    });
    await call('PUT', planPath(id), { ...editable(plan), weeklyFrequency: 4 });

    expect((await call('DELETE', planPath(id))).status).toBe(204);

    expect((await call('GET', planPath(id))).body.plan).toBeNull();
    expect((await call('DELETE', planPath(id))).body.code).toBe(
      'plan_not_found',
    );
    await assign(api, coach.token, id, {
      templateId: template.id,
      weeklyFrequency: 4,
    });
    expect(await frequencies(id)).toEqual([3, 4, null, 4]);
  });

  it('refuses an editor of a replaced plan', async () => {
    const { template, id } = await setUp();
    const { plan } = await assign(api, coach.token, id, {
      templateId: template.id,
    });
    await assign(api, coach.token, id, {
      templateId: template.id,
      replace: true,
    });

    const stale = await call('PUT', planPath(id), {
      ...editable(plan),
      weeklyFrequency: 3,
    });

    expect(stale.body.code).toBe('plan_changed');
  });

  it('keeps one plan under simultaneous assignments', async () => {
    const { template, id } = await setUp();

    const results = await Promise.all(
      [1, 2, 3].map(() =>
        call('POST', planPath(id), {
          weeklyFrequency: 3,
          templateId: template.id,
        }),
      ),
    );

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409, 409]);
    expect(await frequencies(id)).toEqual([3]);
  });

  it('goes away with the student, leaving the template', async () => {
    const { template, id } = await setUp();
    await assign(api, coach.token, id, { templateId: template.id });

    expect((await call('DELETE', `/organization/students/${id}`)).status).toBe(
      204,
    );

    expect((await api.query('SELECT 1 FROM training_plans')).length).toBe(1);
    expect(
      (await api.query('SELECT 1 FROM student_training_frequencies')).length,
    ).toBe(0);
    expect((await call('GET', `${TEMPLATES}/${template.id}`)).body).toEqual(
      template,
    );
  });
});
