import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const verify = (token: string) => api.request('POST', '/auth/mail/verify', { body: { token } });
const pending = () => api.createOwner({}, false);

describe('email verification', () => {
  it('blocks private operations, then frees them for the same session', async () => {
    const owner = await pending();

    const before = await api.request('GET', '/organization', { token: owner.token });
    expect(before.status).toBe(403);
    expect(before.body.code).toBe('email_unverified');
    expect(before.body).not.toHaveProperty('name');
    const me = await api.request('GET', '/auth/me', { token: owner.token });
    expect(me.body).toMatchObject({ email: owner.email, emailVerified: false });

    const verified = await verify(await api.linkToken(owner.email, '/verificar-email'));
    expect(verified.status).toBe(200);

    const after = await api.request('GET', '/organization', { token: owner.token });
    expect(after.status).toBe(200);
    expect(after.body.name).toBe('Ana Souza Personal');
  });

  it('refuses a link already used', async () => {
    const owner = await pending();
    const token = await api.linkToken(owner.email, '/verificar-email');
    await verify(token);

    expect((await verify(token)).status).toBe(400);
  });

  it('refuses an expired link and an unknown one with the same answer', async () => {
    const owner = await pending();
    const token = await api.linkToken(owner.email, '/verificar-email');
    await api.query(`UPDATE auth_email_tokens SET expires_at = now() - interval '1 minute'`);

    const expired = await verify(token);
    const unknown = await verify('unknown-token');

    expect(expired.status).toBe(400);
    expect(unknown.body.message).toBe(expired.body.message);
  });

  it('invalidates the other pending links once one is used', async () => {
    const owner = await pending();
    const first = await api.linkToken(owner.email, '/verificar-email');
    api.mailbox.clear();
    await api.request('POST', '/auth/mail/verification', { token: owner.token });
    await verify(await api.linkToken(owner.email, '/verificar-email'));

    expect((await verify(first)).status).toBe(400);
  });

  it('sends a new link, at most three times in ten minutes', async () => {
    const owner = await pending();
    const resend = () =>
      api.request('POST', '/auth/mail/verification', { token: owner.token, ip: '192.0.2.1' });

    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await resend()).status).toBe(202);
    }
    expect((await resend()).status).toBe(429);
    expect(api.mailbox.filter({ to: owner.email })).toHaveLength(4);
  });

  it('refuses to resend to a verified account and sends nothing', async () => {
    const owner = await api.createOwner();
    api.mailbox.clear();

    const response = await api.request('POST', '/auth/mail/verification', { token: owner.token });

    expect(response.status).toBe(409);
    api.mailbox.assertNotSent();
  });
});
