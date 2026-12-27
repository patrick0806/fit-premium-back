import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { enrollAdmin } from './support/admin';
import { createTestApp, type TestApp } from './support/app';
import { createTenant } from './support/students';

let api: TestApp;
let admin: string;
let owner: Awaited<ReturnType<typeof createTenant>>;

beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  owner = await createTenant(api);
  ({ token: admin } = await enrollAdmin(api));
});
afterAll(() => api.close());

const read = () => api.request('GET', '/public/plans');
const catalog = (standardPrice: number) => ({
  FREE: { studentLimit: 1, priceCents: 0 },
  BASIC: { studentLimit: 10, priceCents: 3990 },
  STANDARD: { studentLimit: 30, priceCents: standardPrice },
});

describe('public catalog', () => {
  it('answers without an account, with limit and price only', async () => {
    await api.query(
      `UPDATE subscriptions SET plan = 'BUSINESS', custom_student_limit = 777, custom_price_cents = 55555`,
    );

    const response = await read();

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      plans: [
        { plan: 'FREE', studentLimit: 1, priceCents: 0 },
        { plan: 'BASIC', studentLimit: 10, priceCents: 3990 },
        { plan: 'STANDARD', studentLimit: 30, priceCents: 7990 },
      ],
    });
  });

  it('shows a new value right after the administrator changes it', async () => {
    const saved = await api.request('PUT', '/admin/plans', {
      token: admin,
      body: catalog(12000),
    });
    expect(saved.status).toBeLessThan(300);

    expect((await read()).body.plans[2].priceCents).toBe(12000);
  });

  it('refuses any change without an administrator', async () => {
    for (const token of [undefined, owner.token]) {
      const refused = await api.request('PUT', '/admin/plans', {
        token,
        body: catalog(1),
      });
      expect([401, 403]).toContain(refused.status);
    }
    const written = await api.request('PUT', '/public/plans', {
      body: catalog(1),
    });
    expect(written.status).toBe(404);
    expect((await read()).body.plans[2].priceCents).toBe(7990);
  });
});
