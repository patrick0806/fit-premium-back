import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import {
  accept,
  createCoach,
  invite,
  studentRefresh,
  studentSignIn,
} from './support/studentFlow';

const NEW = 'nova-senha-456';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const change = (
  area: 'auth' | 'student',
  token: string,
  body: object = { currentPassword: PASSWORD, newPassword: NEW },
  ip?: string,
) => api.request('PUT', `/${area}/me/password`, { token, body, ip });

const signIn = (login: string, password: string) =>
  api.request('POST', '/auth/sign-in', { body: { login, password } });
const refresh = (token: string) =>
  api.request('POST', '/auth/refresh', { refresh: token });

describe('password of the owner', () => {
  it('keeps this session and ends the others and the reset link', async () => {
    const owner = await api.createOwner({}, false);
    const other = await signIn(owner.email, PASSWORD);
    await api.request('POST', '/auth/password/forgot', {
      body: { email: owner.email },
    });
    const resetToken = await api.linkToken(owner.email, '/redefinir-senha');

    const changed = await change('auth', owner.token);

    expect(changed.status).toBe(200);
    expect((await refresh(changed.refresh!)).status).toBe(200);
    expect((await refresh(other.refresh!)).status).toBe(401);
    expect((await signIn(owner.email, PASSWORD)).status).toBe(401);
    expect((await signIn(owner.email, NEW)).status).toBe(200);
    const reset = await api.request('POST', '/auth/password/reset', {
      body: { token: resetToken, password: 'mais-uma-789' },
    });
    expect(reset.status).toBeGreaterThanOrEqual(400);
    // The verification of the email still waits for the owner.
    expect(
      await api.query(
        "SELECT 1 FROM auth_email_tokens WHERE purpose = 'email-verification'",
      ),
    ).toHaveLength(1);
  });

  it('changes nothing with a wrong, repeated or short password', async () => {
    const owner = await api.createOwner();
    for (const [body, status, code] of [
      [{ currentPassword: 'errada-123', newPassword: NEW }, 422, 'password_incorrect'],
      [{ currentPassword: PASSWORD, newPassword: PASSWORD }, 422, 'password_unchanged'],
      [{ currentPassword: PASSWORD, newPassword: 'curta' }, 400, undefined],
    ] as const) {
      const refused = await change('auth', owner.token, body);
      expect(refused.status).toBe(status);
      if (code) expect(refused.body.code).toBe(code);
    }
    expect((await refresh(owner.refresh)).status).toBe(200);
    expect((await signIn(owner.email, PASSWORD)).status).toBe(200);
  });

  it('limits the attempts of one account and origin', async () => {
    const owner = await api.createOwner();
    const wrong = { currentPassword: 'errada-123', newPassword: NEW };
    for (let i = 0; i < 5; i++) {
      expect((await change('auth', owner.token, wrong, '10.9.9.9')).status).toBe(422);
    }

    expect((await change('auth', owner.token, wrong, '10.9.9.9')).status).toBe(429);
  });
});

describe('password of the student', () => {
  async function activated(ownerEmail = 'ana@example.com') {
    const coach = await createCoach(api, ownerEmail);
    const { token } = await invite(api, coach);
    const session = await accept(api, coach, token);
    return { coach, session, token: session.body.accessToken as string };
  }

  it('keeps this session, ends the others and leaves another account alone', async () => {
    const a = await activated();
    const b = await activated('bia@example.com');
    const other = await studentSignIn(api, a.coach);
    await api.request('POST', '/student-auth/password/forgot', {
      body: { slug: a.coach.slug, email: 'lia@example.com' },
    });
    const resetToken = await api.linkToken('lia@example.com', '/redefinir-senha');

    const changed = await change('student', a.token);

    expect(changed.status).toBe(200);
    expect((await studentRefresh(api, changed.studentRefresh!)).status).toBe(200);
    expect((await studentRefresh(api, other.studentRefresh!)).status).toBe(401);
    expect((await studentSignIn(api, a.coach)).status).toBe(401);
    expect(
      (await studentSignIn(api, a.coach, 'lia@example.com', NEW)).status,
    ).toBe(200);
    const reset = await api.request('POST', '/student-auth/password/reset', {
      body: { slug: a.coach.slug, token: resetToken, password: 'mais-uma-789' },
    });
    expect(reset.body.code).toBe('link_invalid');
    expect((await studentSignIn(api, b.coach)).status).toBe(200);
    expect(
      (await studentRefresh(api, b.session.studentRefresh!)).status,
    ).toBe(200);
  });

  it('refuses a wrong or repeated password and limits the attempts', async () => {
    const { token } = await activated();
    const wrong = { currentPassword: 'errada-123', newPassword: NEW };
    const same = { currentPassword: PASSWORD, newPassword: PASSWORD };

    expect((await change('student', token, same, '10.8.8.8')).body.code).toBe(
      'password_unchanged',
    );
    for (let i = 0; i < 4; i++) {
      expect((await change('student', token, wrong, '10.8.8.8')).body.code).toBe(
        'password_incorrect',
      );
    }
    expect((await change('student', token, wrong, '10.8.8.8')).status).toBe(429);
  });
});
