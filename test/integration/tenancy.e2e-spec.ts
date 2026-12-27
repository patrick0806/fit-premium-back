import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

async function twoOrganizations() {
  const ana = await api.createOwner({ cnpj: '11.222.333/0001-81' });
  const bia = await api.createOwner({ email: 'bia@example.com', organizationName: 'Bia Coach' });
  const read = async (token: string) =>
    (await api.request('GET', '/organization', { token })).body;
  return { ana, bia, a: await read(ana.token), b: await read(bia.token) };
}

describe('tenant isolation', () => {
  it('gives each owner only their own organization', async () => {
    const { a, b } = await twoOrganizations();

    const studentAccessAddress = expect.stringMatching(
      /\/p\/[a-z0-9-]+\/aluno$/,
    );

    expect(a).toEqual({ id: expect.any(String), name: 'Ana Souza Personal', cnpj: '11222333000181', studentAccessAddress, studentAddressChangedAt: null, deletionScheduledFor: null });
    expect(b).toEqual({ id: expect.any(String), name: 'Bia Coach', cnpj: null, studentAccessAddress, studentAddressChangedAt: null, deletionScheduledFor: null });
    expect(a.studentAccessAddress).not.toBe(b.studentAccessAddress);
    expect(a.id).not.toBe(b.id);
  });

  it('ignores another organization sent in address, header or body', async () => {
    const { ana, a, b } = await twoOrganizations();

    const attempts = [
      await api.request('GET', `/organization?organizationId=${b.id}`, { token: ana.token }),
      await api.request('GET', '/organization', {
        token: ana.token,
        headers: { 'x-organization-id': b.id, organizationid: b.id },
      }),
      await api.request('GET', '/organization', {
        token: ana.token,
        body: { organizationId: b.id },
      }),
    ];
    for (const attempt of attempts) {
      expect(attempt.body).toEqual(a);
    }
    const byPath = await api.request('GET', `/organization/${b.id}`, { token: ana.token });
    expect(byPath.status).toBe(404);
  });

  it('refuses a platform admin, who has no organization', async () => {
    const { ana } = await twoOrganizations();
    await api.query(
      `INSERT INTO users (name, email, password, role, email_verified, mfa_enrollment_expires_at)
       SELECT 'Admin', 'admin@example.com', password, 'ADMIN', true, now() + interval '1 hour'
         FROM users WHERE email = $1`,
      [ana.email],
    );
    const owner = await api.request('POST', '/auth/sign-in', {
      body: { login: 'admin@example.com', password: PASSWORD },
    });
    expect(owner.status).toBe(401);
    const signedIn = await api.request('POST', '/admin/auth/sign-in', {
      body: { email: 'admin@example.com', password: PASSWORD },
    });

    const response = await api.request('GET', '/organization', { token: signedIn.body.accessToken });

    expect(response.status).toBe(403);
    expect(response.body.code).toBeUndefined();
  });

  it('refuses a call without session', async () => {
    expect((await api.request('GET', '/organization')).status).toBe(401);
  });

  it('keeps one account per organization', async () => {
    await api.createOwner();

    await expect(
      api.query(
        `INSERT INTO users (organization_id, name, email, password)
         SELECT organization_id, 'Outra', 'outra@example.com', password FROM users`,
      ),
    ).rejects.toThrow('users_organization_idx');
  });
});
