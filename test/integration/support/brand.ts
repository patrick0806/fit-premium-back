import { expect } from 'vitest';
import sharp from 'sharp';
import type { TestApp } from './app';

export const png = (width = 40, height = 20) =>
  sharp({ create: { width, height, channels: 3, background: '#f97316' } })
    .png()
    .toBuffer();

export async function uploadImage(
  api: TestApp,
  token: string,
): Promise<string> {
  const response = await api.upload(token, await png());
  expect(response.status).toBe(201);
  return response.body.id;
}

/** The whole screen, as `PUT /organization/brand` receives it. */
export const brandBody = (
  logoImageId: string | null,
  content: object = {},
  name = 'Ana Forte',
) => ({
  brand: {
    name,
    logoImageId,
    primaryColor: '#F97316',
    secondaryColor: '#18181B',
  },
  template: 'MODERN',
  content,
});

export const completeContent = {
  presentation: {
    headline: 'Treino com método',
    description: 'Sobre mim',
    cref: '094821-G/SP',
  },
  contact: { whatsapp: '(11) 98765-4321' },
};

/** Saves the required fields and gives the organization a known address. */
export async function preparePage(api: TestApp, token: string, slug: string) {
  const logo = await uploadImage(api, token);
  const saved = await api.request('PUT', '/organization/brand', {
    token,
    body: brandBody(logo, completeContent),
  });
  expect(saved.status).toBe(200);
  // Fixed for the owner: set here so the tests know it.
  const own = await api.request('GET', '/organization', { token });
  await api.query('UPDATE organizations SET slug = $1 WHERE id = $2', [
    slug,
    own.body.id,
  ]);
  return logo;
}

export const publish = (api: TestApp, token: string) =>
  api.request('POST', '/organization/brand/publish', { token });
