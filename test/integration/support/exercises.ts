import { expect } from 'vitest';
import type { TestApp } from './app';

export const BASE = '/organization/exercises';

export const body = (extra: object = {}) => ({
  name: 'Agachamento búlgaro',
  muscleGroup: 'QUADRICEPS',
  category: 'FREE_WEIGHT',
  ...extra,
});

/** A valid enough MP4: the server only reads the `ftyp` box. */
export const mp4 = (size = 4096, fill = 'a') => {
  const data = Buffer.alloc(size, fill);
  data.write('\0\0\0\x18ftypmp42', 0, 'latin1');
  return data;
};

export async function authorize(
  api: TestApp,
  token: string,
  file: Buffer,
  contentType = 'video/mp4',
) {
  const response = await api.request('POST', `${BASE}/media/uploads`, {
    token,
    body: { contentType, size: file.length },
  });
  expect(response.status).toBe(201);
  return response.body as {
    id: string;
    upload: { url: string; headers: Record<string, string> };
  };
}

export const send = (
  api: TestApp,
  upload: { url: string; headers: Record<string, string> },
  file: Buffer,
) =>
  api.signed(
    'PUT',
    upload.url,
    { ...upload.headers, 'content-length': String(file.length) },
    file,
  );

export const complete = (api: TestApp, token: string, id: string) =>
  api.request('POST', `${BASE}/media/${id}/complete`, { token });

/** Authorized, sent and verified. */
export async function uploadVideo(api: TestApp, token: string, file = mp4()) {
  const { id, upload } = await authorize(api, token, file);
  expect((await send(api, upload, file)).status).toBe(200);
  expect((await complete(api, token, id)).status).toBe(200);
  return { id, upload, file };
}

export async function create(api: TestApp, token: string, extra: object = {}) {
  const response = await api.request('POST', BASE, { token, body: body(extra) });
  expect(response.status).toBe(201);
  return response.body;
}

/** A catalog exercise, as the sync command leaves it. */
export async function seedGlobal(api: TestApp, name: string, key: string) {
  const [row] = await api.query<{ id: string }>(
    `INSERT INTO exercises (catalog_key, name, muscle_group, category, instructions)
     VALUES ($1, $2, 'QUADRICEPS', 'FREE_WEIGHT', 'Original') RETURNING id`,
    [key, name],
  );
  return row.id;
}
