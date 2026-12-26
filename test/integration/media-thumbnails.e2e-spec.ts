import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { getDiskToken, type StorageDisk } from '@nestjs/storage';
import sharp from 'sharp';
import { generateThumbnails } from '../../src/modules/exercises/thumbnails/generateThumbnails';
import { ThumbnailsRepository } from '../../src/modules/exercises/thumbnails/thumbnails.repository';
import { ImageProcessor } from '../../src/shared/media/imageProcessor';
import { createTestApp, type TestApp } from './support/app';
import { png } from './support/brand';
import { captureLogs } from './support/logs';
import {
  activeStudent,
  assign,
  content,
  createCoach,
  createTemplate,
} from './support/training';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

async function exerciseWithImage(token: string) {
  const media = await api.upload(
    token,
    await png(600, 400),
    'image/png',
    'a.png',
    '/organization/exercises/media/images',
  );
  expect(media.status).toBe(201);
  const exercise = await api.request('POST', '/organization/exercises', {
    token,
    body: {
      name: 'Agachamento',
      muscleGroup: 'QUADRICEPS',
      category: 'FREE_WEIGHT',
      mediaId: media.body.id,
    },
  });
  expect(exercise.status).toBe(201);
  return { id: exercise.body.id as string, mediaId: media.body.id as string };
}

const preview = expect.objectContaining({
  mediaKind: 'IMAGE',
  thumbnailUrl: expect.stringContaining('.thumb.webp'),
});

const image = async (url: string) => {
  const file = await api.signed('GET', url);
  expect(file.status).toBe(200);
  return sharp(file.data).metadata();
};

describe('thumbnail of an exercise image', () => {
  it('comes with the library, the templates, the plan and the open session', async () => {
    const coach = await createCoach(api);
    const other = await createCoach(api, 'bia@example.com');
    const { id } = await exerciseWithImage(coach.token);
    const get = (path: string, token: string) =>
      api.request('GET', path, { token });
    const logs = captureLogs();
    logs.start();

    const library = await get(
      '/organization/exercises?scope=OWN',
      coach.token,
    );
    expect(library.body.content[0]).toEqual(preview);
    expect(await image(library.body.content[0].thumbnailUrl)).toMatchObject({
      width: 160,
      height: 160,
    });
    expect(
      (await get('/organization/exercises?scope=OWN', other.token)).body
        .content,
    ).toEqual([]);

    const template = await createTemplate(api, coach.token, content(id));
    const read = await get(
      `/organization/training-templates/${template.id}`,
      coach.token,
    );
    expect(read.body.workouts[0].exercises[0]).toEqual(preview);

    const student = await activeStudent(api, coach);
    await assign(api, coach.token, student.id, content(id));
    const plan = await get('/student/training-plan', student.token);
    const workout = plan.body.plan.workouts[0];
    expect(workout.exercises[0]).toEqual(preview);

    const session = await api.request('POST', '/student/training-sessions', {
      token: student.token,
      body: { workoutId: workout.id },
    });
    expect(session.body.exercises[0]).toEqual(preview);
    expect(logs.lines.join('\n')).toContain('/student/training-plan');
    expect(logs.lines.join('\n')).not.toContain('.thumb.webp');
  });

  it('is generated once for the images uploaded before', async () => {
    const coach = await createCoach(api);
    await exerciseWithImage(coach.token);
    await api.query('UPDATE exercise_media SET has_thumbnail = false');
    const disk = api.app.get<StorageDisk>(getDiskToken('files'), {
      strict: false,
    });
    const pool = new pg.Pool({
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT ?? 5432),
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_NAME,
    });
    const run = () =>
      generateThumbnails(
        new ThumbnailsRepository(drizzle({ client: pool })),
        disk,
        new ImageProcessor(),
        () => {},
      );
    const used = () =>
      api.query('SELECT size, has_thumbnail FROM exercise_media');
    const before = await used();

    expect(await run()).toEqual({ done: 1, failed: 0 });
    expect(await run()).toEqual({ done: 0, failed: 0 });

    expect(await used()).toEqual([{ ...before[0], has_thumbnail: true }]);
    await pool.end();
  });
});
