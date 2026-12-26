import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_REFRESH_COOKIE_NAME } from '../../src/shared/utils/refreshCookie.util';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import { enrollAdmin, EMAIL, OWN_PASSWORD, withOperator } from './support/admin';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const signIn = (body: object) =>
  api.request('POST', '/admin/auth/sign-in', { body: { email: EMAIL, ...body } });
const cookie = (value: string) => ({ cookie: `${ADMIN_REFRESH_COOKIE_NAME}=${value}` });
const refresh = (value: string) =>
  api.request('POST', '/admin/auth/refresh', { headers: cookie(value) });

describe('administrator access', () => {
  it('goes from the temporary password to a session with the second factor', async () => {
    const admin = await enrollAdmin(api);

    expect(admin.setupStatuses).toEqual({ beforeSetup: 401, me: 200 });
    expect(admin.recoveryCodes).toHaveLength(10);
    const actions = await api.query('SELECT action FROM platform_audit_events ORDER BY created_at, action');
    expect(actions.map((row) => row.action)).toEqual(['admin.created', 'admin.mfa_enrolled', 'admin.sign_in']);

    const withoutCode = await signIn({ password: OWN_PASSWORD });
    expect(withoutCode.status).toBe(401);
    expect(withoutCode.body.code).toBe('mfa_required');
  });

  it('accepts a recovery code once and keeps no secret readable', async () => {
    const admin = await enrollAdmin(api);
    const recoveryCode = admin.recoveryCodes[0];

    expect((await signIn({ password: OWN_PASSWORD, recoveryCode })).status).toBe(200);
    expect((await signIn({ password: OWN_PASSWORD, recoveryCode })).status).toBe(401);

    const [stored] = await api.query('SELECT secret FROM auth_mfa_totp');
    expect(stored.secret).not.toContain(admin.secret);
  });

  it('renews with its own cookie and signs out', async () => {
    const admin = await enrollAdmin(api);

    const renewed = await refresh(admin.cookie);
    expect(renewed.status).toBe(200);
    expect((await api.request('POST', '/auth/refresh', { refresh: admin.cookie })).status).toBe(401);
  });

  it('keeps owner and administrator areas apart', async () => {
    const owner = await api.createOwner();
    const admin = await enrollAdmin(api);

    expect((await api.request('GET', '/admin/auth/me', { token: owner.token })).status).not.toBe(200);
    expect((await api.request('GET', '/admin/auth/me')).status).toBe(401);
    for (const path of ['/organization', '/auth/me']) {
      expect((await api.request('GET', path, { token: admin.token })).status).toBe(403);
    }
    const contact = await api.request('PUT', '/auth/me/contact', {
      token: admin.token,
      body: { name: 'Outro', email: 'outro@example.com', currentPassword: OWN_PASSWORD },
    });
    expect(contact.status).toBe(403);
    const password = await api.request('PUT', '/auth/me/password', {
      token: admin.token,
      body: { currentPassword: OWN_PASSWORD, newPassword: 'outra-senha-456' },
    });
    expect(password.status).toBe(403);
    expect((await signIn({ password: PASSWORD })).status).toBe(401);
    const asOwner = await api.request('POST', '/admin/auth/sign-in', {
      body: { email: owner.email, password: PASSWORD },
    });
    expect(asOwner.status).toBe(401);
  });

  it('never turns an owner into an administrator', async () => {
    const owner = await api.createOwner();

    await expect(
      withOperator((operator) => operator.create(owner.email, 'Ana')),
    ).rejects.toThrow('already has an account');
    await expect(
      withOperator((operator) => operator.reset(owner.email)),
    ).rejects.toThrow('no administrator');
    expect(await api.query('SELECT role FROM users')).toEqual([{ role: 'USER' }]);
    expect(await api.query('SELECT 1 FROM platform_audit_events')).toEqual([]);
  });

  it('refuses the disabled administrator at once, and reset starts over', async () => {
    const admin = await enrollAdmin(api);

    await withOperator((operator) => operator.disable(EMAIL));
    expect((await api.request('GET', '/admin/auth/me', { token: admin.token })).status).toBe(401);
    expect((await refresh(admin.cookie)).status).toBe(401);

    const temporary = await withOperator((operator) => operator.reset(EMAIL));
    const again = await signIn({ password: temporary, recoveryCode: admin.recoveryCodes[1] });
    expect(again.body).toMatchObject({ setupRequired: true });
    expect((await api.query('SELECT 1 FROM auth_mfa_recovery_codes')).length).toBe(0);
  });
});
