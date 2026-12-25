import { Logger, type LoggerService } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  authorize,
  BASE,
  body,
  complete,
  create,
  mp4,
  send,
  uploadVideo,
} from './support/exercises';
import { png } from './support/brand';

let api: TestApp;
let token: string;
beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  token = (await api.createOwner()).token;
});
afterAll(() => api.close());

describe('video upload', () => {
  it('goes from authorization to partial reading and replacement', async () => {
    const file = mp4(8192);
    const { id } = await uploadVideo(api, token, file);
    const exercise = await create(api, token, { mediaId: id });

    const whole = await api.signed('GET', exercise.media.url);
    const part = await api.signed('GET', exercise.media.url, {
      range: 'bytes=4000-4009',
    });
    const next = await uploadVideo(api, token, mp4(5000, 'b'));
    const replaced = await api.request('PUT', `${BASE}/${exercise.id}`, {
      token,
      body: body({ mediaId: next.id }),
    });

    expect(exercise.media).toMatchObject({ id, kind: 'VIDEO' });
    expect(whole.status).toBe(200);
    expect(whole.data.equals(file)).toBe(true);
    expect(whole.headers['content-type']).toBe('video/mp4');
    expect(whole.headers['content-disposition']).toMatch(/^inline/);
    expect(whole.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(part.status).toBe(206);
    expect(part.data.equals(file.subarray(4000, 4010))).toBe(true);
    expect(replaced.body.media.id).toBe(next.id);
  });

  it('accepts a GIF and an image, the image without the direct upload', async () => {
    const gif = Buffer.from('GIF89a' + 'x'.repeat(100));
    const { id, upload } = await authorize(api, token, gif, 'image/gif');
    await send(api, upload, gif);
    const done = await complete(api, token, id);
    const image = await api.upload(
      token,
      await png(),
      'image/png',
      'a.png',
      `${BASE}/media/images`,
    );
    const exercise = await create(api, token, { mediaId: image.body.id });
    const read = await api.signed('GET', exercise.media.url);

    expect(done.body).toEqual({ id, kind: 'GIF' });
    expect(image.status).toBe(201);
    expect(read.headers['content-type']).toBe('image/webp');
  });

  it('cannot change an accepted file with the address still valid', async () => {
    const { id, upload, file } = await uploadVideo(api, token);
    const exercise = await create(api, token, { mediaId: id });

    const again = await send(api, upload, mp4(file.length, 'z'));
    const repeated = await complete(api, token, id);
    const read = await api.signed('GET', exercise.media.url);

    expect(again.status).toBe(200);
    expect(repeated.status).toBe(200);
    expect(read.data.equals(file)).toBe(true);
  });

  it('refuses altered and expired addresses', async () => {
    const file = mp4();
    const { upload } = await authorize(api, token, file);
    const altered = upload.url.replace(/length=\d+/, 'length=9999999');

    expect((await send(api, { ...upload, url: altered }, file)).status).toBe(403);
    expect((await send(api, upload, mp4(5000))).status).toBe(403);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 16 * 60_000);
      expect((await send(api, upload, file)).status).toBe(403);
    } finally {
      vi.useRealTimers();
    }
    const { id } = await uploadVideo(api, token);
    const exercise = await create(api, token, { mediaId: id });
    const read = await api.signed(
      'GET',
      exercise.media.url.replace(id, '00000000-0000-4000-8000-000000000000'),
    );
    expect(read.status).toBe(403);
  });

  it('removes what is not what it declared', async () => {
    const fake = Buffer.from('<html>not a video</html>');
    const { id, upload } = await authorize(api, token, fake);
    await send(api, upload, fake);

    const refused = await complete(api, token, id);
    const after = await complete(api, token, id);

    expect(refused.status).toBe(415);
    expect(refused.body.code).toBe('media_type_unsupported');
    expect(after.body.code).toBe('media_not_found');
  });

  it('does not accept unverified media in an exercise', async () => {
    const { id } = await authorize(api, token, mp4());

    const missing = await complete(api, token, id);
    const created = await api.request('POST', BASE, {
      token,
      body: body({ mediaId: id }),
    });

    expect(missing.body.code).toBe('media_not_uploaded');
    expect(created.body.code).toBe('media_not_found');
  });

  it('lets only one of two simultaneous uploads take the last space', async () => {
    await api.query(
      `INSERT INTO exercise_media (organization_id, kind, content_type, size, status)
       SELECT id, 'VIDEO', 'video/mp4', $1, 'READY' FROM organizations`,
      [2 * 1024 ** 3 - 6000],
    );
    const post = () =>
      api.request('POST', `${BASE}/media/uploads`, {
        token,
        body: { contentType: 'video/mp4', size: 4096 },
      });

    const results = await Promise.all([post(), post(), post()]);

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409, 409]);
    expect(
      results.find((r) => r.status === 409)!.body.code,
    ).toBe('media_storage_full');
  });

  it('never writes signed addresses to the logs', async () => {
    const lines: string[] = [];
    const record = (...parts: unknown[]) => {
      lines.push(parts.map((p) => JSON.stringify(p)).join(' '));
    };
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
    try {
      const { id, upload, file } = await uploadVideo(api, token);
      const exercise = await create(api, token, { mediaId: id });
      await api.signed('GET', exercise.media.url);
      await send(api, { ...upload, url: upload.url + 'x' }, file);

      const output = lines.join('\n');
      expect(output).toContain('/api/v1/files');
      expect(output).not.toContain('signature=');
    } finally {
      vi.restoreAllMocks();
      Logger.overrideLogger(['log', 'error', 'warn']);
    }
  });
});
