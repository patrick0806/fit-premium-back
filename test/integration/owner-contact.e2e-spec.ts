import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(() => api.reset());

const PHONE = { phoneNumber: '(11) 98765-4321' };
const signIn = (login: string, ip?: string) =>
  api.request('POST', '/auth/sign-in', {
    body: { login, password: PASSWORD },
    ip,
  });

const change = (token: string, body: object) =>
  api.request('PUT', '/auth/me/contact', {
    token,
    body: { currentPassword: PASSWORD, ...body },
  });

describe('owner sign-in by email or phone', () => {
  it('accepts both, with or without mask', async () => {
    await api.createOwner(PHONE);
    await api.createOwner({ email: 'sem@example.com' });

    for (const login of [
      'ANA@example.com',
      '11987654321',
      '+55 (11) 98765-4321',
      'sem@example.com',
    ]) {
      expect([login, (await signIn(login)).status]).toEqual([login, 200]);
    }
    expect((await signIn('11900000000')).status).toBe(401);
    expect((await signIn('ana')).status).toBe(400);
  });

  it('counts the masks of one phone together', async () => {
    const ip = '192.0.2.20';
    for (const mask of [
      '11987654321',
      '(11) 98765-4321',
      '11 98765 4321',
      '+55 11 987654321',
      '11-987654321',
    ]) {
      expect((await signIn(mask, ip)).status).toBe(401);
    }

    expect((await signIn('11987654321', ip)).status).toBe(429);
  });
});

describe('repeated phone', () => {
  it('is refused at sign-up, without an orphan organization', async () => {
    await api.createOwner(PHONE);

    const response = await api.request('POST', '/auth/sign-up', {
      body: api.signUpBody({ email: 'bia@example.com', ...PHONE }),
    });

    expect(response.body.code).toBe('phone_taken');
    expect(await api.query('SELECT 1 FROM organizations')).toHaveLength(1);
  });

  it('lets exactly one of two simultaneous sign-ups win', async () => {
    const results = await Promise.all(
      ['um@example.com', 'dois@example.com'].map((email) =>
        api.request('POST', '/auth/sign-up', {
          body: api.signUpBody({ email, ...PHONE }),
        }),
      ),
    );

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(results.find((r) => r.status === 409)!.body.code).toBe(
      'phone_taken',
    );
    expect(await api.query('SELECT 1 FROM organizations')).toHaveLength(1);
  });
});

describe('change of email and phone', () => {
  it('blocks the private area until the new email is confirmed', async () => {
    const owner = await api.createOwner(PHONE);
    api.mailbox.clear();
    await api.request('POST', '/auth/password/forgot', {
      body: { email: owner.email },
    });
    const oldReset = await api.linkToken(owner.email, '/redefinir-senha');

    const changed = await change(owner.token, {
      email: 'nova@example.com',
      phoneNumber: null,
    });

    expect(changed.body).toMatchObject({
      email: 'nova@example.com',
      emailVerified: false,
      phoneNumber: null,
      verificationEmailSent: true,
    });
    expect(changed.body).not.toHaveProperty('password');
    const blocked = await api.request('GET', '/organization', {
      token: owner.token,
    });
    expect(blocked.body.code).toBe('email_unverified');
    const reset = await api.request('POST', '/auth/password/reset', {
      body: { token: oldReset, password: 'outra-senha-456' },
    });
    expect(reset.status).toBe(400);
    expect((await signIn('11987654321')).status).toBe(401);
    expect((await signIn(owner.email)).status).toBe(401);
    expect((await signIn('nova@example.com')).status).toBe(200);

    const token = await api.linkToken('nova@example.com', '/verificar-email');
    await api.request('POST', '/auth/mail/verify', { body: { token } });
    expect(
      (await api.request('GET', '/organization', { token: owner.token }))
        .status,
    ).toBe(200);
  });

  it('refuses a wrong password and another account, changing nothing', async () => {
    await api.createOwner(PHONE);
    const bia = await api.createOwner({ email: 'bia@example.com' });

    const wrong = await change(bia.token, {
      email: 'x@example.com',
      phoneNumber: null,
      currentPassword: 'senha-errada',
    });
    const taken = await change(bia.token, {
      email: 'x@example.com',
      phoneNumber: '11987654321',
    });
    const me = await api.request('GET', '/auth/me', { token: bia.token });

    expect([wrong.status, wrong.body.code]).toEqual([
      422,
      'password_incorrect',
    ]);
    expect([taken.status, taken.body.code]).toEqual([409, 'phone_taken']);
    expect(me.body).toMatchObject({
      email: 'bia@example.com',
      emailVerified: true,
      phoneNumber: null,
    });
  });
});
