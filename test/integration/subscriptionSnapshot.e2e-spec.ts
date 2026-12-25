import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { createTenant, seedStudents } from './support/students';

let api: TestApp;
let writer: pg.Client;

beforeAll(async () => {
  api = await createTestApp();
  await api.reset();
  writer = new pg.Client({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  await writer.connect();
});
afterAll(async () => {
  await writer.end();
  await api.close();
});

/** Some statement is waiting for a lock on the students. */
const readerIsWaiting = () =>
  vi.waitFor(async () => {
    const waiting = await api.query(
      `SELECT 1 FROM pg_locks WHERE NOT granted AND relation = 'students'::regclass`,
    );
    expect(waiting).not.toHaveLength(0);
  });

describe('subscription query during a change', () => {
  it('never mixes the plan of before with the students of after', async () => {
    const { token, organizationId } = await createTenant(api);
    await seedStudents(api, organizationId, 'ACTIVE', 10);

    // Holds the students, so the reading stops at the count while the plan
    // grows and an eleventh student is activated, in one commit.
    await writer.query('BEGIN');
    await writer.query('LOCK TABLE students IN ACCESS EXCLUSIVE MODE');
    const reading = api.request('GET', '/organization/subscription', { token });
    await readerIsWaiting();
    await writer.query(`UPDATE subscriptions SET plan = 'STANDARD'`);
    await writer.query(
      `INSERT INTO students (organization_id, name, email, status)
       VALUES ($1, 'Aluno', 'extra@example.com', 'ACTIVE')`,
      [organizationId],
    );
    await writer.query('COMMIT');

    const { body } = await reading;
    expect(body.students.active).toBeLessThanOrEqual(body.students.limit);
    expect(body).toMatchObject({
      plan: 'STANDARD',
      students: { active: 11, limit: 30 },
    });
  });
});
