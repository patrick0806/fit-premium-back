import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ADMIN_REFRESH_COOKIE_NAME } from '../../src/shared/utils/refreshCookie.util';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import { enrollAdmin } from './support/admin';
import { captureLogs } from './support/logs';
import { ACCEPTED, createCoach, invite, STUDENTS } from './support/studentFlow';

const NEW_PASSWORD = 'outra-senha-forte-456';
let api: TestApp;
const { lines, start: captureOutput } = captureLogs();
beforeAll(async () => {
  api = await createTestApp();
  captureOutput();
});
afterAll(async () => {
  vi.restoreAllMocks();
  await api.close();
});
beforeEach(async () => {
  await api.reset();
  lines.length = 0;
});

interface Row {
  ip: string;
  account_type: string;
  account_id: string;
  age: number;
}
const recordsFrom = (ip: string) =>
  api.query<Row>(
    `SELECT host(ip) AS ip, account_type, account_id,
            extract(epoch FROM now() - occurred_at)::float AS age
       FROM access_records WHERE ip = $1`,
    [ip],
  );
const total = async () =>
  (await api.query('SELECT 1 FROM access_records')).length;

let last = 0;
/** One request from an address of its own, and what it left. */
async function from(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  options: Parameters<TestApp['request']>[2] = {},
) {
  const ip = `198.51.100.${++last}`;
  const response = await api.request(method, path, { ...options, ip });
  return { ip, response, records: await recordsFrom(ip) };
}

function expectOne(
  { ip, response, records }: Awaited<ReturnType<typeof from>>,
  type: string,
  id: string,
) {
  expect(response.status).toBeLessThan(300);
  expect(response.body.accessToken).toEqual(expect.any(String));
  expect(records).toEqual([
    { ip, account_type: type, account_id: id, age: expect.any(Number) },
  ]);
  expect(records[0].age).toBeGreaterThanOrEqual(0);
  expect(records[0].age).toBeLessThan(30);
}

describe('access records', () => {
  it('keeps one for each access granted to an owner', async () => {
    const signUp = await from('POST', '/auth/sign-up', {
      body: api.signUpBody(),
    });
    const [{ id }] = await api.query<{ id: string }>('SELECT id FROM users');
    expectOne(signUp, 'user', id);
    const signIn = await from('POST', '/auth/sign-in', {
      body: { login: 'ana@example.com', password: PASSWORD },
    });
    expectOne(signIn, 'user', id);
    const renewed = await from('POST', '/auth/refresh', {
      refresh: signIn.response.refresh,
    });
    expectOne(renewed, 'user', id);
    const contact = await from('PUT', '/auth/me/contact', {
      token: renewed.response.body.accessToken,
      body: {
        email: 'ana@example.com',
        phoneNumber: '11987654321',
        currentPassword: PASSWORD,
      },
    });
    expectOne(contact, 'user', id);
    const password = await from('PUT', '/auth/me/password', {
      token: contact.response.body.accessToken,
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });
    expectOne(password, 'user', id);
    expect(await total()).toBe(5);
  });

  it('keeps one for each access granted to a student', async () => {
    const coach = await createCoach(api);
    const { id, token } = await invite(api, coach, 'lia@example.com');
    const accepted = await from('POST', '/student-auth/accept-invite', {
      body: { slug: coach.slug, token, password: PASSWORD, ...ACCEPTED },
    });
    expectOne(accepted, 'student', id);
    const signIn = await from('POST', '/student-auth/sign-in', {
      body: { slug: coach.slug, login: 'lia@example.com', password: PASSWORD },
    });
    expectOne(signIn, 'student', id);
    const renewed = await from('POST', '/student-auth/refresh', {
      studentRefresh: signIn.response.studentRefresh,
    });
    expectOne(renewed, 'student', id);
    const contact = await from('PUT', '/student/me/contact', {
      token: renewed.response.body.accessToken,
      body: {
        email: 'lia@example.com',
        phoneNumber: '11912345678',
        currentPassword: PASSWORD,
      },
    });
    expectOne(contact, 'student', id);
    const password = await from('PUT', '/student/me/password', {
      token: contact.response.body.accessToken,
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });
    expectOne(password, 'student', id);

    const seen = await api.request('GET', `${STUDENTS}/${id}`, {
      token: coach.token,
    });
    expect(seen.status).toBe(200);
    expect(JSON.stringify(seen.body)).not.toContain('198.51.100.');
  });

  it('keeps the ones of an administrator', async () => {
    const admin = await enrollAdmin(api);
    const [{ id }] = await api.query<{ id: string }>('SELECT id FROM users');
    // The setup access and the one with the second factor.
    expect(
      await api.query('SELECT account_type, account_id FROM access_records'),
    ).toEqual([
      { account_type: 'user', account_id: id },
      { account_type: 'user', account_id: id },
    ]);

    const renewed = await from('POST', '/admin/auth/refresh', {
      headers: { cookie: `${ADMIN_REFRESH_COOKIE_NAME}=${admin.cookie}` },
    });
    expectOne(renewed, 'user', id);
  });

  it('keeps none for refusals, visits and ordinary use', async () => {
    const coach = await createCoach(api);
    const before = await total();
    const attempts = [
      await from('POST', '/auth/sign-in', {
        body: { login: 'ana@example.com', password: 'senha-errada-123' },
      }),
      await from('POST', '/auth/refresh', { refresh: 'expired' }),
      await from('POST', '/student-auth/refresh'),
      await from('GET', `/public/pages/${coach.slug}`),
      await from('GET', '/health'),
      await from('GET', '/organization', { token: coach.token }),
    ];

    expect(attempts.map(({ response }) => response.status)).toEqual([
      401, 401, 401, 404, 200, 200,
    ]);
    expect(await total()).toBe(before);
  });

  it('never writes the address to the logs, and a failure stops nobody', async () => {
    const owner = await api.createOwner();
    await api.query(
      `ALTER TABLE access_records ADD CONSTRAINT forced_failure
         CHECK (ip <> '192.0.2.77') NOT VALID`,
    );
    try {
      const renewed = await api.request('POST', '/auth/refresh', {
        refresh: owner.refresh,
        ip: '192.0.2.77',
      });
      expect(renewed.status).toBe(200);
      expect(renewed.body.accessToken).toEqual(expect.any(String));
      const again = await api.request('POST', '/auth/refresh', {
        refresh: renewed.refresh,
        ip: '192.0.2.78',
      });
      expect(again.status).toBe(200);
    } finally {
      await api.query(
        'ALTER TABLE access_records DROP CONSTRAINT forced_failure',
      );
    }

    expect(await recordsFrom('192.0.2.77')).toEqual([]);
    expect(await recordsFrom('192.0.2.78')).toHaveLength(1);
    const output = lines.join('\n');
    expect(output).toContain('access_record.write_failed');
    expect(output).toContain('23514');
    expect(output).toContain('/api/v1/auth/refresh');
    expect(output).not.toMatch(/192\.0\.2\./);
    const [{ id }] = await api.query<{ id: string }>('SELECT id FROM users');
    expect(output).not.toContain(id);
  });

  it('discards only what completed six months, when the API starts', async () => {
    await api.query(
      `INSERT INTO access_records (occurred_at, ip, account_type, account_id)
       SELECT now() - age::interval, '192.0.2.1', 'user', gen_random_uuid()
         FROM unnest($1::text[]) AS age`,
      [
        [
          '6 months 1 day',
          '6 months 1 minute',
          '6 months -1 minute',
          '5 months',
        ],
      ],
    );

    const restarted = await createTestApp();
    await restarted.close();

    const ages = await api.query<{ whole: boolean }>(
      `SELECT occurred_at < now() - interval '6 months' AS whole FROM access_records`,
    );
    expect(ages).toEqual([{ whole: false }, { whole: false }]);
  });

  it('outlives the student, with nothing but the code', async () => {
    const coach = await createCoach(api);
    const { id, token } = await invite(api, coach, 'lia@example.com');
    const { ip } = await from('POST', '/student-auth/accept-invite', {
      body: { slug: coach.slug, token, password: PASSWORD, ...ACCEPTED },
    });

    const removed = await api.request('DELETE', `${STUDENTS}/${id}`, {
      token: coach.token,
    });

    expect(removed.status).toBeLessThan(300);
    expect(await api.query('SELECT 1 FROM students')).toEqual([]);
    expect(await recordsFrom(ip)).toEqual([
      expect.objectContaining({ account_type: 'student', account_id: id }),
    ]);
  });
});
