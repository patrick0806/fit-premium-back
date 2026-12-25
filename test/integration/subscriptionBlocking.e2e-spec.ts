import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import {
  countByStatus,
  createTenant,
  seedStudents,
  studentOperations,
} from './support/students';

// Before the application is imported: it reads the environment on load.
vi.hoisted(() => {
  process.env.SUBSCRIPTION_ENFORCED_FROM = '2020-01-01T00:00:00Z';
});

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const setStatus = (status: string) =>
  api.query('UPDATE subscriptions SET status = $1::subscription_status', [
    status,
  ]);
const endTrial = () =>
  api.query(
    "UPDATE subscriptions SET trial_ends_at = now() - interval '1 second'",
  );
const organization = (token: string) =>
  api.request('GET', '/organization', { token });

describe('blocking turned on', () => {
  it('lets a running trial operate and blocks it when it ends', async () => {
    const { token } = await createTenant(api);
    expect((await organization(token)).status).toBe(200);

    await endTrial();
    const response = await organization(token);

    expect(response.status).toBe(402);
    expect(response.body.code).toBe('subscription_required');
  });

  it.each([
    ['ACTIVE', 200],
    ['PAYMENT_PENDING', 200],
    ['CANCELED', 200],
    ['SUSPENDED', 402],
    ['EXPIRED', 402],
  ])('answers %s with %i', async (status, expected) => {
    const { token } = await createTenant(api);
    await setStatus(status);

    expect((await organization(token)).status).toBe(expected);
  });

  it.each(['/organization/exercises', '/organization/exercises/media/uploads'])(
    'refuses %s to a blocked organization',
    async (path) => {
      const { token } = await createTenant(api);
      await setStatus('EXPIRED');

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
    await setStatus('EXPIRED');

    const current = await api.request('GET', '/organization/subscription', {
      token,
    });
    expect(current.status).toBe(200);
    expect(current.body).toMatchObject({ blocked: true, status: 'EXPIRED' });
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
    await setStatus('EXPIRED');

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
    await setStatus('EXPIRED');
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
