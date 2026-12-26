import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const signIn = (email: string, password = PASSWORD, ip?: string) =>
  api.request('POST', '/auth/sign-in', {
    body: { login: email, password },
    ip,
  });
const refresh = (cookie?: string) =>
  api.request('POST', '/auth/refresh', { refresh: cookie });
const disable = () => api.query('UPDATE users SET is_active = false');

describe('session', () => {
  it('signs in, even after the trial has ended', async () => {
    const owner = await api.createOwner();
    await api.query(
      `UPDATE subscriptions SET trial_ends_at = now() - interval '1 day'`,
    );

    const response = await signIn(owner.email);

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.refresh).toEqual(expect.any(String));
  });

  it('refuses unknown email, wrong password and disabled account alike', async () => {
    const owner = await api.createOwner();
    const unknown = await signIn('nobody@example.com');
    const wrong = await signIn(owner.email, 'wrong-password');
    await disable();
    const disabled = await signIn(owner.email);

    for (const response of [unknown, wrong, disabled]) {
      expect(response.status).toBe(401);
      expect(response.body.message).toBe(unknown.body.message);
      expect(response.refresh).toBeUndefined();
    }
  });

  it('limits attempts for the same email and origin', async () => {
    const owner = await api.createOwner();
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(
        (await signIn(owner.email, 'wrong-password', '192.0.2.2')).status,
      ).toBe(401);
    }

    expect((await signIn(owner.email, PASSWORD, '192.0.2.2')).status).toBe(429);
  });

  it('signs with the origin of the product as issuer', async () => {
    const owner = await api.createOwner();

    const claims = JSON.parse(
      Buffer.from(owner.token.split('.')[1], 'base64url').toString(),
    );

    expect(claims.iss).toBe(new URL(process.env.APP_URL!).origin);
  });

  it('rotates the refresh credential and ends the session on reuse', async () => {
    const owner = await api.createOwner();
    const first = await refresh(owner.refresh);
    expect(first.status).toBe(200);
    expect(first.refresh).not.toBe(owner.refresh);

    expect((await refresh(owner.refresh)).status).toBe(401);
    expect((await refresh(first.refresh)).status).toBe(401);
  });

  it('signs out, and signing out without a session still succeeds', async () => {
    const owner = await api.createOwner();

    const out = await api.request('POST', '/auth/sign-out', {
      refresh: owner.refresh,
    });
    expect(out.status).toBe(204);
    expect((await refresh(owner.refresh)).status).toBe(401);
    expect((await api.request('POST', '/auth/sign-out')).status).toBe(204);
  });

  it('refuses a disabled account even with an unexpired access token', async () => {
    const owner = await api.createOwner();
    await disable();

    expect(
      (await api.request('GET', '/auth/me', { token: owner.token })).status,
    ).toBe(401);
    expect(
      (await api.request('GET', '/organization', { token: owner.token }))
        .status,
    ).toBe(401);
    expect((await refresh(owner.refresh)).status).toBe(401);
  });

  it('answers the own account without secrets, and only with a session', async () => {
    const owner = await api.createOwner({
      cref: '094821-G/SP',
      phoneNumber: '(11) 98765-4321',
    });

    const me = await api.request('GET', '/auth/me', { token: owner.token });

    expect(Object.keys(me.body).sort()).toEqual(
      [
        'cref',
        'email',
        'emailVerified',
        'id',
        'name',
        'pendingDocuments',
        'phoneNumber',
      ].sort(),
    );
    expect(me.body).toMatchObject({
      cref: '094821GSP',
      phoneNumber: '11987654321',
    });
    expect((await api.request('GET', '/auth/me')).status).toBe(401);
  });
});

describe('password recovery', () => {
  const forgot = (email: string) =>
    api.request('POST', '/auth/password/forgot', { body: { email } });
  const resetPassword = (token: string, password: string) =>
    api.request('POST', '/auth/password/reset', { body: { token, password } });

  it('answers alike for known and unknown emails', async () => {
    const owner = await api.createOwner();
    api.mailbox.clear();

    const known = await forgot(owner.email);
    const unknown = await forgot('nobody@example.com');

    expect([known.status, unknown.status]).toEqual([202, 202]);
    expect(unknown.body).toEqual(known.body);
    await api.linkToken(owner.email, '/redefinir-senha');
    api.mailbox.assertNotSent({ to: 'nobody@example.com' });
  });

  it('ends every session and leaves the verification as it was', async () => {
    const owner = await api.createOwner({}, false);
    await forgot(owner.email);
    const token = await api.linkToken(owner.email, '/redefinir-senha');

    expect((await resetPassword(token, 'another-password')).status).toBe(204);

    expect((await refresh(owner.refresh)).status).toBe(401);
    expect((await signIn(owner.email)).status).toBe(401);
    expect((await signIn(owner.email, 'another-password')).status).toBe(200);
    const [user] = await api.query('SELECT email_verified FROM users');
    expect(user).toEqual({ email_verified: false });
    expect((await resetPassword(token, 'third-password')).status).toBe(400);
  });
});
