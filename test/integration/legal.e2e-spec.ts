import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LEGAL_VERSIONS } from '../../src/shared/constants/legal';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import {
  accept,
  ACCEPTED,
  createCoach,
  invite,
  me,
  type Coach,
} from './support/studentFlow';

let api: TestApp;
let ana: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
});

const CURRENT = [
  { document: 'TERMS', version: LEGAL_VERSIONS.TERMS },
  { document: 'PRIVACY_POLICY', version: LEGAL_VERSIONS.PRIVACY_POLICY },
];

const activate = (token: string, body: object) =>
  api.request('POST', '/student-auth/accept-invite', {
    body: { accessCode: ana.code, token, password: PASSWORD, ...body },
  });

const acceptedBy = (column: 'student_id' | 'user_id') =>
  api.query<{ document: string; version: string; accepted_at: string }>(
    `SELECT document, version, accepted_at FROM legal_acceptances
      WHERE ${column} IS NOT NULL ORDER BY document`,
  );

const forget = (column: 'student_id' | 'user_id') =>
  api.query(`DELETE FROM legal_acceptances WHERE ${column} IS NOT NULL`);

describe('acceptance at the activation of the student', () => {
  it('refuses without the acceptance and keeps the link', async () => {
    const lia = await invite(api, ana);

    expect((await activate(lia.token, {})).status).toBe(400);
    expect(
      (await activate(lia.token, { ...ACCEPTED, termsAccepted: false })).status,
    ).toBe(400);
    expect((await accept(api, ana, lia.token)).status).toBe(200);
  });

  it('refuses an old version and keeps the link', async () => {
    const lia = await invite(api, ana);

    const refused = await activate(lia.token, {
      ...ACCEPTED,
      privacyVersion: '2020-01-01',
    });

    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('legal_outdated');
    expect(await acceptedBy('student_id')).toEqual([]);
    expect((await accept(api, ana, lia.token)).status).toBe(200);
  });

  it('records both documents, and the student has nothing pending', async () => {
    const lia = await invite(api, ana);

    const activated = await accept(api, ana, lia.token);

    expect(await acceptedBy('student_id')).toHaveLength(2);
    const profile = await me(api, activated.body.accessToken);
    expect(profile.body.pendingDocuments).toEqual([]);
  });
});

describe('new acceptance of a signed in person', () => {
  async function student() {
    const lia = await invite(api, ana);
    const activated = await accept(api, ana, lia.token);
    await forget('student_id');
    return activated.body.accessToken as string;
  }
  const acceptAsStudent = (token: string, documents: object[]) =>
    api.request('POST', '/student/me/legal-acceptances', {
      token,
      body: { documents },
    });

  it('tells the student what is pending and records it once', async () => {
    const token = await student();
    expect((await me(api, token)).body.pendingDocuments).toEqual(CURRENT);

    expect((await acceptAsStudent(token, CURRENT)).status).toBe(204);
    const first = await acceptedBy('student_id');
    expect((await acceptAsStudent(token, CURRENT)).status).toBe(204);

    expect(await acceptedBy('student_id')).toEqual(first);
    expect((await me(api, token)).body.pendingDocuments).toEqual([]);
  });

  it('refuses an old version and records nothing', async () => {
    const token = await student();

    const response = await acceptAsStudent(token, [
      CURRENT[0],
      { document: 'PRIVACY_POLICY', version: '2020-01-01' },
    ]);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('legal_outdated');
    expect(await acceptedBy('student_id')).toEqual([]);
  });

  it('works for an owner with the email unverified and the organization blocked', async () => {
    await forget('user_id');
    await api.query(`UPDATE subscriptions SET status = 'SUSPENDED'`);
    const account = () => api.request('GET', '/auth/me', { token: ana.token });
    expect((await account()).body.pendingDocuments).toEqual(CURRENT);

    const response = await api.request('POST', '/auth/me/legal-acceptances', {
      token: ana.token,
      body: { documents: CURRENT },
    });

    expect(response.status).toBe(204);
    expect((await account()).body.pendingDocuments).toEqual([]);
  });

  it('records only for the person of the session', async () => {
    const token = await student();
    await forget('user_id');

    expect(
      (
        await api.request('POST', '/auth/me/legal-acceptances', {
          token,
          body: { documents: CURRENT },
        })
      ).status,
    ).toBe(401);
    expect((await acceptAsStudent(ana.token, CURRENT)).status).toBe(401);
    expect(
      (await api.request('POST', '/student/me/legal-acceptances', { body: {} }))
        .status,
    ).toBe(401);
    expect(await acceptedBy('user_id')).toEqual([]);
    expect(await acceptedBy('student_id')).toEqual([]);
  });
});
