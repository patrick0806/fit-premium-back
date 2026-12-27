import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  ANAMNESIS_VERSION,
  LEGAL_VERSIONS,
} from '../../src/shared/constants/legal';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import { create } from './support/exercises';
import { content, createCoach } from './support/training';
import { STUDENTS, type Coach } from './support/studentFlow';

let api: TestApp;
let ana: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
});

const answers = {
  goal: 'MUSCLE',
  experience: 'NONE',
  daysPerWeek: 3,
  timePerWorkout: '30_TO_45',
  place: 'Academia',
  heartCondition: false,
  chestPain: true,
  dizziness: false,
  otherDisease: { has: false },
  pain: { has: false },
  surgery: { has: false },
  medication: { has: false },
  onlySupervised: false,
  pregnancy: 'NOT_APPLICABLE',
  smoker: false,
  weightKg: 70,
};
const register = (email: string, phoneNumber: string, extra: object = {}) =>
  api.request('POST', STUDENTS, {
    token: ana.token,
    body: { name: 'Lia Martins', email, phoneNumber, ...extra },
  });

/** Asks for the anamnesis and creates the password through the link. */
async function invited(studentId: string, email: string, phone: string) {
  const asked = await api.request(
    'POST',
    `${STUDENTS}/${studentId}/anamnesis`,
    {
      token: ana.token,
    },
  );
  expect(asked.status).toBe(200);
  const token = /token=([\w-]+)/.exec(asked.body.message)![1];
  const [{ slug }] = await api.query<{ slug: string }>(
    'SELECT slug FROM organizations LIMIT 1',
  );
  const info = await api.request('POST', '/student-auth/invite-info', {
    body: { slug, token },
  });
  expect(info.body).toMatchObject({ anamnesis: true, email });
  return api.request('POST', '/student-auth/accept-invite', {
    body: {
      slug,
      token,
      password: PASSWORD,
      email,
      phoneNumber: phone,
      termsAccepted: true,
      termsVersion: LEGAL_VERSIONS.TERMS,
      privacyAcknowledged: true,
      privacyVersion: LEGAL_VERSIONS.PRIVACY_POLICY,
    },
  });
}

describe('anamnesis', () => {
  it('tells the personal what the student did, only once unread', async () => {
    const student = await register('lia@example.com', '11987654321', {
      forAnamnesis: true,
    });
    const session = await invited(
      student.body.id,
      'lia@example.com',
      '11987654321',
    );
    await api.request('POST', '/student/anamnesis', {
      token: session.body.accessToken,
      body: { consentVersion: ANAMNESIS_VERSION, answers },
    });
    const news = () =>
      api.request('GET', '/organization/notifications', { token: ana.token });

    const first = await news();
    expect(first.body.unread).toBe(2);
    expect(first.body.items.map((item: { type: string }) => item.type)).toEqual(
      ['ANAMNESIS_ANSWERED', 'ACCESS_CREATED'],
    );
    expect(JSON.stringify(first.body)).not.toContain('chestPain');

    await api.request('POST', '/organization/notifications/seen', {
      token: ana.token,
    });
    expect((await news()).body.unread).toBe(0);

    const other = await createCoach(api, 'outro@example.com');
    const theirs = await api.request('GET', '/organization/notifications', {
      token: other.token,
    });
    expect(theirs.body.items).toEqual([]);
  });

  it('takes a student from the link to a seat only with a plan', async () => {
    // One seat, so that the second plan has none left.
    await api.query(
      `UPDATE subscriptions SET plan = 'FREE', status = 'FREE',
              custom_student_limit = NULL, custom_price_cents = NULL`,
    );
    const first = await register('a@example.com', '11911111111');
    expect(first.status).toBe(201);
    const accepted = await invited(
      first.body.id,
      'a@example.com',
      '11911111111',
    );
    expect(accepted.status).toBe(200);
    const token = accepted.body.accessToken;
    const me = () => api.request('GET', '/student/me', { token });
    expect((await me()).body).toMatchObject({
      anamnesisOnly: true,
      anamnesisPending: true,
    });
    for (const path of ['/student/training-plan', '/student/measurements']) {
      expect((await api.request('GET', path, { token })).status).toBe(403);
    }

    const sent = await api.request('POST', '/student/anamnesis', {
      token,
      body: { consentVersion: ANAMNESIS_VERSION, answers },
    });
    expect(sent.status).toBe(204);
    const seen = await api.request(
      'GET',
      `${STUDENTS}/${first.body.id}/anamnesis`,
      { token: ana.token },
    );
    expect(seen.body.records[0].answers.chestPain).toBe(true);
    const bia = await createCoach(api, 'bia@example.test');
    expect(
      (
        await api.request('GET', `${STUDENTS}/${first.body.id}/anamnesis`, {
          token: bia.token,
        })
      ).status,
    ).toBe(404);

    // The only free seat goes to whoever gets a plan first.
    const second = await register('b@example.com', '11922222222', {
      forAnamnesis: true,
    });
    await invited(second.body.id, 'b@example.com', '11922222222');
    const exercise = await create(api, ana.token, {});
    const assign = (id: string) =>
      api.request('POST', `${STUDENTS}/${id}/training-plan`, {
        token: ana.token,
        body: { weeklyFrequency: 3, ...content(exercise.id) },
      });
    expect((await assign(first.body.id)).status).toBe(201);
    expect((await me()).body.anamnesisOnly).toBe(false);
    expect((await assign(second.body.id)).body.code).toBe(
      'student_limit_reached',
    );
    const rows = await api.query<{ status: string }>(
      'SELECT status FROM students ORDER BY email',
    );
    expect(rows.map((row) => row.status)).toEqual(['ACTIVE', 'ANAMNESIS_ONLY']);
    const full = await register('c@example.com', '11933333333');
    expect(full.body.code).toBe('student_limit_reached');

    await api.request('DELETE', '/student/health-consent', { token });
    for (const table of ['student_anamneses', 'student_measurements']) {
      const [{ total }] = await api.query<{ total: number }>(
        `SELECT count(*)::int AS total FROM ${table}
          WHERE student_id = '${first.body.id}'`,
      );
      expect(total).toBe(0);
    }
  });
});
