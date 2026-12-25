import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { createTestApp, type TestApp } from './support/app';
import {
  brandBody,
  completeContent,
  png,
  preparePage,
  publish,
  uploadImage,
} from './support/brand';
import { createTenant } from './support/students';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const own = (token: string) =>
  api.request('GET', '/organization/brand', { token });
const publicPage = (slug: string) =>
  api.request('GET', `/public/pages/${slug}`);
const save = (token: string, body: object) =>
  api.request('PUT', '/organization/brand', { token, body });

describe('coach page', () => {
  it('goes from the defaults to published, edited, renamed and unpublished', async () => {
    const { token } = await createTenant(api);
    const first = await own(token);
    expect(first.body).toMatchObject({
      brand: { name: 'Ana Souza Personal', logoImageId: null },
      published: false,
      suggestedSlug: 'ana-souza-personal',
    });
    const refused = await publish(api, token);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('page_requirements_missing');
    expect(
      refused.body.details[0].additionalProperties.map(
        (p: { name: string }) => p.name,
      ),
    ).toEqual(['slug', 'logo', 'whatsapp', 'description']);

    const logo = await preparePage(api, token, 'ana-souza');
    expect((await publicPage('ana-souza')).status).toBe(404);
    expect((await publish(api, token)).status).toBe(200);
    expect((await publish(api, token)).body.published).toBe(true);

    const page = await publicPage('ana-souza');
    expect(page.status).toBe(200);
    expect(page.body).toMatchObject({
      brand: { name: 'Ana Forte', logoImageId: logo },
      template: 'MODERN',
      content: {
        contact: { whatsapp: '11987654321' },
        presentation: { cref: '094821GSP' },
      },
    });

    await save(token, {
      ...brandBody(logo, { ...completeContent, specialties: ['Força'] }),
      template: 'EDITORIAL',
    });
    expect((await publicPage('ana-souza')).body).toMatchObject({
      template: 'EDITORIAL',
      content: { specialties: ['Força'] },
    });

    const removed = await save(token, brandBody(null, completeContent));
    expect(removed.status).toBe(409);
    expect((await publicPage('ana-souza')).body.brand.logoImageId).toBe(logo);

    await api.request('PUT', '/organization/brand/slug', {
      token,
      body: { slug: 'ana-forte' },
    });
    expect((await publicPage('ana-souza')).status).toBe(404);
    expect((await publicPage('ana-forte')).status).toBe(200);

    await api.request('POST', '/organization/brand/unpublish', { token });
    expect((await publicPage('ana-forte')).status).toBe(404);
    expect((await own(token)).body).toMatchObject({
      slug: 'ana-forte',
      published: false,
    });
  });

  it('serves an image to another origin, with cache, as WebP', async () => {
    const { token } = await createTenant(api);
    const id = await uploadImage(api, token);

    const image = await api.download(`/public/images/${id}`);

    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toBe('image/webp');
    expect(image.headers['cache-control']).toBe('public, max-age=3600');
    expect(image.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect((await sharp(image.data).metadata()).format).toBe('webp');
    expect((await api.download('/public/images/nao-existe')).status).toBe(404);
  });

  it('refuses what is not an image and what is too large', async () => {
    const { token } = await createTenant(api);

    const svg = await api.upload(
      token,
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    );
    expect(svg.status).toBe(415);
    expect(svg.body.code).toBe('image_type_unsupported');
    const huge = await api.upload(token, Buffer.alloc(10 * 1024 * 1024 + 1));
    expect(huge.status).toBe(413);
    expect(await api.query('SELECT * FROM brand_images')).toHaveLength(0);
  });

  it('removes images unused for a day on the next upload', async () => {
    const { token } = await createTenant(api);
    const logo = await preparePage(api, token, 'ana-souza');
    const unused = await uploadImage(api, token);
    await api.query(
      "UPDATE brand_images SET created_at = now() - interval '25 hours'",
    );

    const fresh = await uploadImage(api, token);

    const ids = (
      await api.query<{ id: string }>('SELECT id FROM brand_images')
    ).map((r) => r.id);
    expect(ids.sort()).toEqual([logo, fresh].sort());
    expect((await api.download(`/public/images/${unused}`)).status).toBe(404);
    expect((await api.download(`/public/images/${logo}`)).status).toBe(200);
  });

  it('holds the limit of 40 images on simultaneous uploads', async () => {
    const { token, organizationId } = await createTenant(api);
    await api.query(
      `INSERT INTO brand_images (organization_id, width, height)
       SELECT $1, 1, 1 FROM generate_series(1, 39)`,
      [organizationId],
    );
    const file = await png();

    const results = await Promise.all(
      [1, 2, 3, 4].map(() => api.upload(token, file)),
    );

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409, 409, 409]);
    expect(results.find((r) => r.status === 409)!.body.code).toBe(
      'image_limit_reached',
    );
  });
});

describe('between organizations', () => {
  const two = async () => ({
    ana: await createTenant(api),
    bia: await createTenant(api, { email: 'bia@example.com' }),
  });

  it('keeps each brand and its images apart', async () => {
    const { ana, bia } = await two();
    const theirs = await uploadImage(api, bia.token);

    const stolen = await save(ana.token, brandBody(theirs));
    expect(stolen.status).toBe(400);
    expect(stolen.body.code).toBe('image_not_found');
    await save(ana.token, {
      ...brandBody(null),
      organizationId: bia.organizationId,
    });

    expect((await own(ana.token)).body.brand.name).toBe('Ana Forte');
    expect((await own(bia.token)).body.brand.name).toBe('Ana Souza Personal');
  });

  it('gives a slug chosen at once to exactly one', async () => {
    const { ana, bia } = await two();
    for (const slug of ['um', 'dois', 'tres', 'quatro', 'cinco']) {
      const results = await Promise.all(
        [ana, bia].map(({ token }) =>
          api.request('PUT', '/organization/brand/slug', {
            token,
            body: { slug: `disputa-${slug}` },
          }),
        ),
      );

      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)!.body.code).toBe(
        'slug_taken',
      );
    }
  });

  it('frees a slug right away for another organization', async () => {
    const { ana, bia } = await two();
    const choose = (token: string, slug: string) =>
      api.request('PUT', '/organization/brand/slug', { token, body: { slug } });
    await choose(ana.token, 'ana-souza');
    expect((await choose(bia.token, 'ana-souza')).status).toBe(409);

    await choose(ana.token, 'ana-forte');

    expect((await choose(bia.token, 'ana-souza')).status).toBe(200);
  });

  it('never leaves a published page incomplete when publishing races an edition', async () => {
    const { token } = await createTenant(api);
    const logo = await preparePage(api, token, 'ana-souza');
    for (let round = 0; round < 8; round++) {
      await api.request('POST', '/organization/brand/unpublish', { token });
      await save(token, brandBody(logo, completeContent));
      const operations = [
        () => publish(api, token),
        () =>
          save(token, brandBody(logo, { contact: completeContent.contact })),
      ];
      if (round % 2) operations.reverse();

      const results = await Promise.all(operations.map((run) => run()));

      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 409]);
      const { body } = await own(token);
      expect(body.published && body.missing.length > 0).toBe(false);
    }
  });
});
