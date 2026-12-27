import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import {
  countByStatus,
  createTenant,
  seedStudents,
  studentOperations,
} from './support/students';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const setStatus = (status: string) =>
  api.query('UPDATE subscriptions SET status = $1::subscription_status', [
    status,
  ]);
const organization = (token: string) =>
  api.request('GET', '/organization', { token });

describe('suspended organization', () => {
  it('refuses with the reason of the subscription', async () => {
    const { token } = await createTenant(api);
    expect((await organization(token)).status).toBe(200);

    await setStatus('SUSPENDED');
    const response = await organization(token);

    expect(response.status).toBe(402);
    expect(response.body.code).toBe('subscription_required');
  });

  it.each([
    ['FREE', 200],
    ['ACTIVE', 200],
    ['PAYMENT_PENDING', 200],
    ['CANCELED', 200],
    ['SUSPENDED', 402],
  ])('answers %s with %i', async (status, expected) => {
    const { token } = await createTenant(api);
    await setStatus(status);

    expect((await organization(token)).status).toBe(expected);
  });

  it.each(['/organization/exercises', '/organization/exercises/media/uploads'])(
    'refuses %s to a blocked organization',
    async (path) => {
      const { token } = await createTenant(api);
      await setStatus('SUSPENDED');

      const response = await api.request(
        path.endsWith('uploads') ? 'POST' : 'GET',
        path,
        { token },
      );

      expect(response.status).toBe(402);
    },
  );

  it('keeps sign-in, account, subscription and sign-out available', async () => {
    const { token, refresh, email } = await createTenant(api);
    await setStatus('SUSPENDED');

    const current = await api.request('GET', '/organization/subscription', {
      token,
    });
    expect(current.status).toBe(200);
    expect(current.body).toMatchObject({ blocked: true, status: 'SUSPENDED' });
    expect((await api.request('GET', '/auth/me', { token })).status).toBe(200);
    const signIn = await api.request('POST', '/auth/sign-in', {
      body: { login: email, password: PASSWORD },
    });
    expect(signIn.status).toBeLessThan(300);
    expect(
      (await api.request('POST', '/auth/sign-out', { token, refresh })).status,
    ).toBeLessThan(300);
  });

  it('reports the unverified email before the blocking', async () => {
    const { token } = await api.createOwner({}, false);
    await setStatus('SUSPENDED');

    for (const path of ['/organization', '/organization/subscription']) {
      const response = await api.request('GET', path, { token });
      expect(response.status).toBe(403);
      expect(response.body.code).toBe('email_unverified');
    }
  });

  it('gives access back on the next call, with the same session and data', async () => {
    const { token, organizationId } = await createTenant(api);
    await seedStudents(api, organizationId, 'ACTIVE', 3);
    await setStatus('SUSPENDED');
    expect((await organization(token)).status).toBe(402);

    await setStatus('ACTIVE');

    expect((await organization(token)).status).toBe(200);
    expect(await countByStatus(api, organizationId)).toEqual({ ACTIVE: 3 });
  });

  it('gives a blocked organization no new active student', async () => {
    const { organizationId } = await createTenant(api);
    const [pending] = await seedStudents(api, organizationId, 'PENDING', 1);
    const [suspended] = await seedStudents(api, organizationId, 'SUSPENDED', 1);
    await setStatus('SUSPENDED');
    const students = studentOperations(api);
    const required = { status: 402, errorCode: 'subscription_required' };

    await expect(
      students.activate.execute(organizationId, pending),
    ).rejects.toMatchObject({ status: 403, errorCode: 'access_unavailable' });
    await expect(
      students.reactivate.execute(organizationId, suspended),
    ).rejects.toMatchObject(required);
    await expect(
      students.register.execute(organizationId, {
        name: 'João',
        email: 'j@example.com',
      }),
    ).rejects.toMatchObject(required);
    expect(await countByStatus(api, organizationId)).toEqual({
      PENDING: 1,
      SUSPENDED: 1,
    });
  });
});
