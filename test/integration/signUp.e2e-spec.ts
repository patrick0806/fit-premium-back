import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

const signUp = (extra: object = {}) =>
  api.request('POST', '/auth/sign-up', { body: api.signUpBody(extra) });

const counts = async () =>
  (
    await api.query<{ organizations: number; users: number; subscriptions: number; legal: number }>(
      `SELECT (SELECT count(*)::int FROM organizations) AS organizations,
              (SELECT count(*)::int FROM users) AS users,
              (SELECT count(*)::int FROM subscriptions) AS subscriptions,
              (SELECT count(*)::int FROM legal_acceptances) AS legal`,
    )
  )[0];
const nothing = { organizations: 0, users: 0, subscriptions: 0, legal: 0 };

describe('sign-up', () => {
  it('creates account, organization, trial and legal records, and signs in', async () => {
    const response = await signUp();

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ verificationEmailSent: true });
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.refresh).toEqual(expect.any(String));
    expect(await counts()).toEqual({ organizations: 1, users: 1, subscriptions: 1, legal: 2 });
    const [row] = await api.query<{ status: string; days: string; linked: boolean }>(
      `SELECT s.status, extract(epoch FROM s.trial_ends_at - l.accepted_at) / 86400 AS days,
              u.organization_id = s.organization_id AS linked
       FROM users u
       JOIN subscriptions s ON s.organization_id = u.organization_id
       JOIN legal_acceptances l ON l.user_id = u.id LIMIT 1`,
    );
    expect(row).toMatchObject({ status: 'TRIAL', linked: true });
    expect(Number(row.days)).toBe(14);
    expect(await api.linkToken('ana@example.com', '/verificar-email')).toBeTruthy();
  });

  it('stores phone, CREF and CNPJ without mask', async () => {
    const response = await signUp({
      phoneNumber: '+55 (11) 98765-4321',
      cref: 'CREF 094821-G/SP',
      cnpj: '11.222.333/0001-81',
    });

    expect(response.status).toBe(201);
    const [row] = await api.query(
      `SELECT u.phone_number, u.cref, o.cnpj FROM users u
       JOIN organizations o ON o.id = u.organization_id`,
    );
    expect(row).toEqual({ phone_number: '11987654321', cref: '094821GSP', cnpj: '11222333000181' });
  });

  it('refuses a registered email without creating an organization', async () => {
    await signUp();

    const response = await signUp({ email: ' ANA@example.com ' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('email_taken');
    expect(await counts()).toMatchObject({ organizations: 1, users: 1 });
  });

  it('completes only one of two simultaneous sign-ups, without orphans', async () => {
    const responses = await Promise.all([signUp(), signUp()]);

    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await counts()).toEqual({ organizations: 1, users: 1, subscriptions: 1, legal: 2 });
  });

  it('refuses an outdated version of the legal documents', async () => {
    const response = await signUp({ termsVersion: '2000-01-01' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('legal_outdated');
    expect(await counts()).toEqual(nothing);
  });

  it.each([
    ['password', { password: '1234567' }],
    ['cnpj', { cnpj: '11.222.333/0001-82' }],
    ['cref', { cref: '094821' }],
    ['phoneNumber', { phoneNumber: '98765-4321' }],
    ['termsAccepted', { termsAccepted: false }],
    ['privacyAcknowledged', { privacyAcknowledged: false }],
  ])('names the invalid field %s and writes nothing', async (field, extra) => {
    const response = await signUp(extra);

    expect(response.status).toBe(400);
    expect(response.body.details[0].additionalProperties.map((p: { name: string }) => p.name)).toEqual(
      [field],
    );
    expect(await counts()).toEqual(nothing);
  });

  it('keeps the account and the session when the email cannot be sent', async () => {
    // The mailer tries three times.
    for (let attempt = 0; attempt < 3; attempt++) {
      api.mailbox.failNext(new Error('provider unavailable'));
    }

    const response = await signUp();

    expect(response.status).toBe(201);
    expect(response.body.verificationEmailSent).toBe(false);
    expect(response.refresh).toEqual(expect.any(String));
    expect(await counts()).toMatchObject({ users: 1 });
  });
});

describe('address of a new organization', () => {
  let api: TestApp;
  beforeAll(async () => (api = await createTestApp()));
  beforeEach(() => api.reset());
  afterAll(() => api.close());

  const signUp = (extra: object) =>
    api.request('POST', '/auth/sign-up', { body: api.signUpBody(extra) });
  const slugs = async () =>
    (
      await api.query<{ slug: string }>(
        'SELECT slug FROM organizations ORDER BY slug',
      )
    ).map((row) => row.slug);

  it('comes from the name, with a suffix when repeated', async () => {
    await signUp({ organizationName: 'Estúdio Ana Souza' });
    await signUp({
      organizationName: 'Estúdio Ana Souza',
      email: 'bia@example.com',
    });

    expect(await slugs()).toEqual([
      'estudio-ana-souza',
      'estudio-ana-souza-2',
    ]);
  });

  it('completes simultaneous sign-ups of the same name', async () => {
    for (let round = 0; round < 3; round++) {
      await api.reset();

      const results = await Promise.all(
        ['ana', 'bia', 'cris'].map((who) =>
          signUp({ email: `${who}@example.com` }),
        ),
      );

      expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
      expect(await slugs()).toEqual([
        'ana-souza-personal',
        'ana-souza-personal-2',
        'ana-souza-personal-3',
      ]);
    }
  });

  it('keeps the refusals of repeated email and phone', async () => {
    await signUp({ phoneNumber: '(11) 98765-4321' });

    expect((await signUp({})).body.code).toBe('email_taken');
    expect(
      (
        await signUp({
          email: 'bia@example.com',
          phoneNumber: '(11) 98765-4321',
        })
      ).body.code,
    ).toBe('phone_taken');
    expect(await slugs()).toHaveLength(1);
  });
});
