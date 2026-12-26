import { RefreshTokenError } from '@nestjs/authentication';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StudentTokenService } from '../../src/shared/students/studentToken.service';
import { studentSubject } from '../../src/shared/students/subject';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import {
  createCoach,
  STUDENTS,
  studentRefresh,
  studentSignIn,
  type Coach,
} from './support/studentFlow';
import { activeStudent } from './support/training';

let api: TestApp;
let ana: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
});

const families = (subject: string) =>
  api.query<{ revoked: boolean }>(
    'SELECT revoked FROM auth_refresh_token_families WHERE user_id = $1',
    [subject],
  );

/** Makes every revocation fail, as a database error in the middle would. */
async function breakingRevocation(work: () => Promise<void>) {
  await api.query(
    `ALTER TABLE auth_refresh_token_families
       ADD CONSTRAINT forced_failure CHECK (NOT revoked) NOT VALID`,
  );
  try {
    await work();
  } finally {
    await api.query(
      'ALTER TABLE auth_refresh_token_families DROP CONSTRAINT forced_failure',
    );
  }
}

async function signedInStudent() {
  const lia = await activeStudent(api, ana);
  const session = await studentSignIn(api, ana);
  return { id: lia.id, refresh: session.studentRefresh! };
}

describe('indivisible changes of access', () => {
  it('keeps the student active when the sessions cannot be ended', async () => {
    const lia = await signedInStudent();

    await breakingRevocation(async () => {
      const response = await api.request(
        'POST',
        `${STUDENTS}/${lia.id}/suspend`,
        { token: ana.token },
      );
      expect(response.status).toBe(500);
    });

    const [student] = await api.query<{ status: string }>(
      'SELECT status FROM students WHERE id = $1',
      [lia.id],
    );
    expect(student.status).toBe('ACTIVE');
    expect(
      await api.query('SELECT 1 FROM student_suspensions'),
    ).toHaveLength(0);
  });

  it('keeps password and link when the reset fails half way', async () => {
    const lia = await signedInStudent();
    await api.request('POST', '/student-auth/password/forgot', {
      body: { accessCode: ana.code, email: 'lia@example.com' },
    });
    const token = await api.linkToken('lia@example.com', '/redefinir-senha');
    const reset = () =>
      api.request('POST', '/student-auth/password/reset', {
        body: { accessCode: ana.code, token, password: 'outra-senha-456' },
      });

    await breakingRevocation(async () => {
      expect((await reset()).status).toBe(500);
    });
    expect((await studentSignIn(api, ana)).status).toBe(200);

    expect((await reset()).status).toBe(204);
    expect((await studentSignIn(api, ana)).status).toBe(401);
    expect((await studentRefresh(api, lia.refresh)).status).toBe(401);
  });
});

describe('sessions of a deleted student', () => {
  it('are never stored, even by a renewal at the same instant', async () => {
    for (let round = 0; round < 5; round++) {
      const lia = await signedInStudent();

      await Promise.all([
        studentRefresh(api, lia.refresh),
        api.request('DELETE', `${STUDENTS}/${lia.id}`, { token: ana.token }),
      ]);

      expect(await families(studentSubject(lia.id))).toEqual([]);
    }
  });

  it('are refused after the deletion', async () => {
    const lia = await signedInStudent();
    await api.request('DELETE', `${STUDENTS}/${lia.id}`, { token: ana.token });
    const tokens = api.app.get(StudentTokenService, { strict: false });

    await expect(tokens.issue(studentSubject(lia.id))).rejects.toBeInstanceOf(
      RefreshTokenError,
    );
    expect(await families(studentSubject(lia.id))).toEqual([]);
  });
});

describe('change of contact with two devices', () => {
  const mailTo = (email: string) => api.mailbox.filter({ to: email });

  it('keeps the owner signed in here and nowhere else', async () => {
    const signIn = () =>
      api.request('POST', '/auth/sign-in', {
        body: { login: 'ana@example.com', password: PASSWORD },
      });
    const here = await signIn();
    const there = await signIn();
    api.mailbox.clear();

    const changed = await api.request('PUT', '/auth/me/contact', {
      token: here.body.accessToken,
      body: {
        email: 'ana@example.com',
        phoneNumber: '11987654321',
        currentPassword: PASSWORD,
      },
    });

    expect(changed.status).toBe(200);
    const refresh = (cookie: string) =>
      api.request('POST', '/auth/refresh', { refresh: cookie });
    expect((await refresh(there.refresh!)).status).toBe(401);
    expect((await refresh(here.refresh!)).status).toBe(401);
    expect((await refresh(changed.refresh!)).status).toBe(200);
    expect(
      (
        await api.request('GET', '/auth/me', {
          token: changed.body.accessToken,
        })
      ).status,
    ).toBe(200);
    const [notice] = mailTo('ana@example.com');
    expect(notice.subject).toContain('mudaram');
    expect(notice.html).toContain('o telefone');
    expect(notice.html).not.toContain('11987654321');
  });

  it('keeps the student signed in here and nowhere else', async () => {
    const lia = await activeStudent(api, ana);
    const here = await studentSignIn(api, ana);
    const there = await studentSignIn(api, ana);
    api.mailbox.clear();

    const changed = await api.request('PUT', '/student/me/contact', {
      token: here.body.accessToken,
      body: {
        email: 'nova@example.com',
        phoneNumber: null,
        currentPassword: PASSWORD,
      },
    });

    expect(lia.id).toBeDefined();
    expect(changed.status).toBe(200);
    expect((await studentRefresh(api, there.studentRefresh!)).status).toBe(401);
    expect((await studentRefresh(api, changed.studentRefresh!)).status).toBe(
      200,
    );
    const [notice] = mailTo('lia@example.com');
    expect(notice.html).toContain('o e-mail');
    expect(notice.html).not.toContain('nova@example.com');
    expect(notice.html).not.toContain('Premium Fit');
  });
});
