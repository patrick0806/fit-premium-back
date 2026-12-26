import { expect } from 'vitest';
import { LEGAL_VERSIONS } from '../../../src/shared/constants/legal';
import { PASSWORD, type TestApp } from './app';
import { createTenant } from './students';

export const STUDENTS = '/organization/students';

/** An owner with the access code of the organization. */
export async function createCoach(api: TestApp, email = 'ana@example.com') {
  const coach = await createTenant(api, { email });
  const organization = await api.request('GET', '/organization', {
    token: coach.token,
  });
  const code = organization.body.studentAccessAddress
    .split('/')
    .pop() as string;
  return { ...coach, code };
}

export type Coach = Awaited<ReturnType<typeof createCoach>>;

/** Registers a student and returns the token of the emailed invite. */
export async function invite(
  api: TestApp,
  coach: Coach,
  email = 'lia@example.com',
  extra: object = {},
) {
  api.mailbox.clear();
  const response = await api.request('POST', STUDENTS, {
    token: coach.token,
    body: { name: 'Lia Martins', email, ...extra },
  });
  expect(response.status).toBe(201);
  return {
    id: response.body.id as string,
    token: await api.linkToken(email, '/convite'),
  };
}

/** What the invite screen sends along with the password. */
export const ACCEPTED = {
  termsAccepted: true,
  termsVersion: LEGAL_VERSIONS.TERMS,
  privacyAcknowledged: true,
  privacyVersion: LEGAL_VERSIONS.PRIVACY_POLICY,
};

export const accept = (
  api: TestApp,
  coach: Coach,
  token: string,
  password = PASSWORD,
) =>
  api.request('POST', '/student-auth/accept-invite', {
    body: { accessCode: coach.code, token, password, ...ACCEPTED },
  });

export const studentSignIn = (
  api: TestApp,
  coach: Coach,
  login = 'lia@example.com',
  password = PASSWORD,
  ip?: string,
) =>
  api.request('POST', '/student-auth/sign-in', {
    body: { accessCode: coach.code, login, password },
    ip,
  });

export const me = (api: TestApp, token: string) =>
  api.request('GET', '/student/me', { token });

export const studentRefresh = (api: TestApp, refresh: string) =>
  api.request('POST', '/student-auth/refresh', { studentRefresh: refresh });
