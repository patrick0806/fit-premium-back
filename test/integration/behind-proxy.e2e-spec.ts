import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';

const PROXY = '172.18.0.2';
let api: TestApp;
let previous: string | undefined;

beforeAll(async () => {
  previous = process.env.TRUST_PROXY;
  process.env.TRUST_PROXY = '1';
  api = await createTestApp();
  await api.reset();
});
afterAll(async () => {
  process.env.TRUST_PROXY = previous;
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
