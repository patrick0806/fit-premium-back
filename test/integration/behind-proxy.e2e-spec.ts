import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';

const PROXY = '172.18.0.2';
let api: TestApp;
const previous = {
  TRUST_PROXY: process.env.TRUST_PROXY,
  CLIENT_PORT_HEADER: process.env.CLIENT_PORT_HEADER,
};

beforeAll(async () => {
  process.env.TRUST_PROXY = '1';
  process.env.CLIENT_PORT_HEADER = 'X-Client-Port';
  api = await createTestApp();
  await api.reset();
});
afterAll(async () => {
  for (const [name, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await api.close();
});

/** The proxy appends the address it saw to whatever the client sent. */
const signIn = (forwarded: string) =>
  api.request('POST', '/auth/sign-in', {
    ip: PROXY,
    headers: { 'x-forwarded-for': forwarded },
    body: { login: 'ninguem@example.com', password: 'senha-errada-123' },
  });

async function exhaust(client: string) {
  let status = 0;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    status = (await signIn(client)).status;
  }
  expect(status).toBe(429);
}

describe('rate limits behind a proxy', () => {
  it('counts each client apart', async () => {
    await exhaust('203.0.113.10');

    expect((await signIn('203.0.113.11')).status).toBe(401);
  });

  it('gives no new attempts to a forged origin', async () => {
    await exhaust('203.0.113.20');

    for (const forged of ['1.1.1.1', '2.2.2.2', '10.0.0.1, 3.3.3.3']) {
      expect((await signIn(`${forged}, 203.0.113.20`)).status).toBe(429);
    }
  });
});

describe('access records behind a proxy', () => {
  const recorded = async (headers: Record<string, string>) => {
    await api.query('TRUNCATE access_records');
    const response = await api.request('POST', '/auth/sign-in', {
      ip: PROXY,
      headers,
      body: { login: 'ana@example.com', password: PASSWORD },
    });
    expect(response.status).toBe(200);
    return api.query(
      'SELECT host(ip) AS ip, source_port AS port FROM access_records',
    );
  };

  it('keep the client, never the proxy nor a forged origin', async () => {
    await api.createOwner();

    expect(
      await recorded({
        'x-forwarded-for': '1.1.1.1, 203.0.113.30',
        'x-client-port': '50123',
      }),
    ).toEqual([{ ip: '203.0.113.30', port: 50123 }]);
    expect(
      await recorded({
        'x-forwarded-for': '203.0.113.31',
        'x-client-port': '70000',
        'x-forwarded-port': '443',
      }),
    ).toEqual([{ ip: '203.0.113.31', port: null }]);
  });
});
