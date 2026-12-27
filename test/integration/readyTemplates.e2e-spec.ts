import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { syncCatalog } from '../../src/modules/exercises/catalog/catalogSync';
import { createTestApp, type TestApp } from './support/app';
import { activeStudent, createCoach } from './support/training';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(() => api.reset());

describe('ready templates', () => {
  it('copies one to the organization of the session only', async () => {
    const client = new pg.Client({
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_NAME,
    });
    await client.connect();
    await syncCatalog(
      client,
      JSON.parse(readFileSync('catalog/exercises.json', 'utf8')),
    );
    await client.end();
    const ana = await createCoach(api);
    const other = await createCoach(api, 'outro@example.com');

    const offered = await api.request('GET', '/organization/ready-templates', {
      token: ana.token,
    });
    expect(offered.body).toHaveLength(6);
    expect(JSON.stringify(offered.body)).not.toContain('indisponível');

    const copied = await api.request(
      'POST',
      '/organization/ready-templates/upper-lower',
      { token: ana.token },
    );
    expect(copied.status).toBe(201);
    const path = `/organization/training-templates/${copied.body.id}`;
    const own = await api.request('GET', path, { token: ana.token });
    expect(own.body.name).toBe('Superior e inferior');
    expect(own.body.workouts).toHaveLength(2);
    expect(
      (await api.request('GET', path, { token: other.token })).status,
    ).toBe(404);

    const lia = await activeStudent(api, ana);
    const given = await api.request(
      'POST',
      `/organization/students/${lia.id}/training-plan`,
      {
        token: ana.token,
        body: { readyTemplateKey: 'upper-lower', weeklyFrequency: 4 },
      },
    );
    expect(given.status).toBe(201);
    expect(given.body).toMatchObject({
      weeklyFrequency: 4,
      plan: { name: 'Superior e inferior' },
    });
    // Given straight to the student: no other template appears.
    const list = await api.request('GET', '/organization/training-templates', {
      token: ana.token,
    });
    expect(list.body.totalElements).toBe(1);
  });
});
