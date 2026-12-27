import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  accept,
  createCoach,
  invite,
  me,
  STUDENTS,
  studentRefresh,
  studentSignIn,
  type Coach,
} from './support/studentFlow';

const NEW_PASSWORD = 'outra-senha-456';
let api: TestApp;
let coach: Coach;

beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  coach = await createCoach(api);
});

const asCoach = (method: 'GET' | 'POST' | 'DELETE', path: string) =>
  api.request(method, `${STUDENTS}${path}`, { token: coach.token });

const forgot = (of: Coach, email = 'lia@example.com') =>
  api.request('POST', '/student-auth/password/forgot', {
    body: { slug: of.slug, email },
  });

const reset = (of: Coach, token: string, password = NEW_PASSWORD) =>
  api.request('POST', '/student-auth/password/reset', {
    body: { slug: of.slug, token, password },
  });

describe('life of a student', () => {
  it('goes from invite to deletion', async () => {
    const { id, token } = await invite(api, coach, 'lia@example.com', {
      phoneNumber: '(11) 98765-4321',
    });
    const activated = await accept(api, coach, token);

    expect(activated.status).toBe(200);
    expect(activated.body).toMatchObject({
      email: 'lia@example.com',
      phoneNumber: '11987654321',
    });
    expect((await me(api, activated.body.accessToken)).body).toEqual({
      name: 'Lia Martins',
      email: 'lia@example.com',
      phoneNumber: '11987654321',
      pendingDocuments: [],
      slug: coach.slug,
      anamnesisOnly: false,
      anamnesisPending: false,
      closingOn: null,
      coachWhatsapp: null,
    });
    expect((await accept(api, coach, token)).body.code).toBe('link_invalid');

    const byPhone = await studentSignIn(api, coach, '+55 11 98765-4321');
    expect(byPhone.status).toBe(200);
    const renewed = await studentRefresh(api, byPhone.studentRefresh!);
    expect(renewed.status).toBe(200);
    // A spent token ends the whole session.
    expect((await studentRefresh(api, byPhone.studentRefresh!)).status).toBe(
      401,
    );
    expect((await studentRefresh(api, renewed.studentRefresh!)).status).toBe(
      401,
    );

    api.mailbox.clear();
    expect((await forgot(coach)).status).toBe(202);
    const resetToken = await api.linkToken(
      'lia@example.com',
      '/redefinir-senha',
    );
    expect((await reset(coach, resetToken)).status).toBe(204);
    expect((await reset(coach, resetToken)).body.code).toBe('link_invalid');
    expect((await studentRefresh(api, activated.studentRefresh!)).status).toBe(
      401,
    );
    const session = await studentSignIn(
      api,
      coach,
      'lia@example.com',
      NEW_PASSWORD,
    );
    expect(session.status).toBe(200);

    await asCoach('POST', `/${id}/suspend`);
    expect((await me(api, session.body.accessToken)).status).toBe(401);
    expect(
      (await studentSignIn(api, coach, 'lia@example.com', NEW_PASSWORD)).body
        .code,
    ).toBe('student_suspended');

    await asCoach('POST', `/${id}/reactivate`);
    expect((await studentRefresh(api, session.studentRefresh!)).status).toBe(
      401,
    );
    const again = await studentSignIn(
      api,
      coach,
      'lia@example.com',
      NEW_PASSWORD,
    );
    expect(again.status).toBe(200);

    expect((await asCoach('DELETE', `/${id}`)).status).toBe(204);
    expect((await me(api, again.body.accessToken)).status).toBe(401);
    expect((await studentRefresh(api, again.studentRefresh!)).status).toBe(401);
  });

  it('refuses the same way unknown, wrong password and pending', async () => {
    const { token } = await invite(api, coach);
    const pending = await studentSignIn(api, coach);
    await accept(api, coach, token);
    const wrong = await studentSignIn(api, coach, undefined, 'senha-errada');
    const unknown = await studentSignIn(api, coach, 'ninguem@example.com');

    for (const response of [pending, wrong, unknown]) {
      expect(response.status).toBe(401);
      expect(response.body.message).toBe(unknown.body.message);
    }
  });

  it('limits attempts by login and origin, whatever the mask', async () => {
    const ip = '192.0.2.10';
    const masks = [
      '11987654321',
      '(11) 98765-4321',
      '11 98765 4321',
      '+55 11 987654321',
      '11-987654321',
    ];
    for (const mask of masks) {
      expect((await studentSignIn(api, coach, mask, 'x', ip)).status).toBe(401);
    }

    expect((await studentSignIn(api, coach, masks[0], 'x', ip)).status).toBe(
      429,
    );
  });

  it('shows the brand on the address and hides a blocked one', async () => {
    const open = await api.request(
      'GET',
      `/public/student-access/${coach.slug}`,
    );
    const unknown = await api.request(
      'GET',
      '/public/student-access/000000000000',
    );

    expect(open.body).toMatchObject({ name: 'Ana Souza Personal' });
    expect(open.body).not.toHaveProperty('id');
    expect(unknown.status).toBe(404);
  });
});

describe('separation', () => {
  it('refuses the access and the renewal of the other side', async () => {
    const { token } = await invite(api, coach);
    const student = await accept(api, coach, token);
    const studentToken = student.body.accessToken as string;

    for (const path of ['/organization', STUDENTS, '/auth/me']) {
      const response = await api.request('GET', path, { token: studentToken });
      expect([path, response.status]).toEqual([path, 401]);
    }
    expect((await me(api, coach.token)).status).toBe(401);

    const asOwner = await api.request('POST', '/auth/refresh', {
      refresh: student.studentRefresh,
    });
    expect(asOwner.status).toBe(401);
    expect((await studentRefresh(api, coach.refresh)).status).toBe(401);
  });

  it('keeps the two sessions of one browser apart', async () => {
    const { token } = await invite(api, coach);
    const student = await accept(api, coach, token);

    await api.request('POST', '/student-auth/sign-out', {
      refresh: coach.refresh,
      studentRefresh: student.studentRefresh,
    });

    expect(
      (await api.request('POST', '/auth/refresh', { refresh: coach.refresh }))
        .status,
    ).toBe(200);
    expect((await studentRefresh(api, student.studentRefresh!)).status).toBe(
      401,
    );
  });

  it('keeps the same person independent in two organizations', async () => {
    const other = await createCoach(api, 'bia@example.com');
    const phone = { phoneNumber: '11987654321' };
    const first = await invite(api, coach, 'lia@example.com', phone);
    const second = await invite(api, other, 'lia@example.com', phone);

    // An invite of one organization is nothing on the other address.
    expect((await accept(api, other, first.token)).body.code).toBe(
      'link_invalid',
    );
    const inA = await accept(api, coach, first.token);
    const inB = await accept(api, other, second.token, NEW_PASSWORD);

    expect((await studentSignIn(api, coach, '11987654321')).status).toBe(200);
    expect(
      (await studentSignIn(api, coach, '11987654321', NEW_PASSWORD)).status,
    ).toBe(401);

    api.mailbox.clear();
    await forgot(coach);
    const token = await api.linkToken('lia@example.com', '/redefinir-senha');
    expect((await reset(other, token)).body.code).toBe('link_invalid');
    expect((await reset(coach, token, 'mais-uma-789')).status).toBe(204);

    expect((await studentRefresh(api, inA.studentRefresh!)).status).toBe(401);
    expect((await studentRefresh(api, inB.studentRefresh!)).status).toBe(200);
    expect(
      (await studentSignIn(api, other, 'lia@example.com', NEW_PASSWORD)).status,
    ).toBe(200);
  });
});

describe('simultaneous use', () => {
  const statuses = async (calls: Promise<{ status: number }>[]) =>
    (await Promise.all(calls)).map((response) => response.status).sort((a, b) => a - b);

  it('activates once with one link or the two channels', async () => {
    const same = await invite(api, coach, 'um@example.com');
    expect(
      await statuses([
        accept(api, coach, same.token),
        accept(api, coach, same.token),
      ]),
    ).toEqual([200, 400]);

    const both = await invite(api, coach, 'dois@example.com', {
      phoneNumber: '11987654321',
    });
    const whatsapp = await asCoach('POST', `/${both.id}/invite/whatsapp`);
    const link = new URL(whatsapp.body.message.split(' ').pop()!);
    expect(
      await statuses([
        accept(api, coach, both.token),
        accept(api, coach, link.searchParams.get('token')!),
      ]),
    ).toEqual([200, 400]);
  });

  it('gives the last seat to one', async () => {
    const first = await invite(api, coach, 'um@example.com');
    const second = await invite(api, coach, 'dois@example.com');
    await api.query(
      `INSERT INTO students (organization_id, name, email, status)
       SELECT $1, 'Aluno', gen_random_uuid() || '@example.com', 'ACTIVE'
         FROM generate_series(1, 9)`,
      [coach.organizationId],
    );

    expect(
      await statuses([
        accept(api, coach, first.token),
        accept(api, coach, second.token),
      ]),
    ).toEqual([200, 403]);
  });

  it('sends one of two resends asked together', async () => {
    const { id } = await invite(api, coach);
    await api.query(
      "UPDATE student_links SET created_at = created_at - interval '2 minutes'",
    );
    api.mailbox.clear();

    expect(
      await statuses([
        asCoach('POST', `/${id}/invite`),
        asCoach('POST', `/${id}/invite`),
      ]),
    ).toEqual([200, 429]);
    expect(api.mailbox.filter({ to: 'lia@example.com' })).toHaveLength(1);
  });

  it('leaves nothing when the deletion races the activation', async () => {
    for (let round = 0; round < 5; round++) {
      const { id, token } = await invite(api, coach, `r${round}@example.com`);
      const [activation, deletion] = await Promise.all([
        accept(api, coach, token),
        asCoach('DELETE', `/${id}`),
      ]);

      expect(deletion.status).toBe(204);
      expect([200, 400]).toContain(activation.status);
      if (activation.status === 200) {
        expect((await me(api, activation.body.accessToken)).status).toBe(401);
      }
    }
    expect(await api.query('SELECT 1 FROM students')).toEqual([]);
    expect(await api.query('SELECT 1 FROM student_links')).toEqual([]);
  });
});
