import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { preparePage, publish } from './support/brand';
import { createTenant } from './support/students';

vi.hoisted(() => {
  process.env.SUBSCRIPTION_ENFORCED_FROM = '2020-01-01T00:00:00Z';
});

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(() => api.reset());
afterAll(() => api.close());

async function published() {
  const owner = await createTenant(api);
  const logo = await preparePage(api, owner.token, 'ana-souza');
  expect((await publish(api, owner.token)).status).toBe(200);
  return { ...owner, logo };
}

const setStatus = (status: string) =>
  api.query('UPDATE subscriptions SET status = $1::subscription_status', [
    status,
  ]);
const page = () => api.request('GET', '/public/pages/ana-souza');

describe('public page and the subscription', () => {
  it('leaves the air while blocked and comes back by itself', async () => {
    const { token, logo } = await published();
    await setStatus('SUSPENDED');

    const blocked = await page();
    const unknown = await api.request('GET', '/public/pages/nao-existe');
    expect(blocked.status).toBe(404);
    expect(blocked.body.message).toBe(unknown.body.message);
    expect(blocked.body.code).toBeUndefined();
    expect((await api.download(`/public/images/${logo}`)).status).toBe(404);
    expect(
      (await api.request('GET', '/organization/brand', { token })).status,
    ).toBe(402);

    await setStatus('ACTIVE');

    expect((await page()).status).toBe(200);
    expect((await api.download(`/public/images/${logo}`)).status).toBe(200);
  });

  it('stays on the air after a voluntary cancellation', async () => {
    await published();
    await setStatus('CANCELED');

    expect((await page()).status).toBe(200);
  });

  it('gives no private data and no identifier', async () => {
    const { email, organizationId } = await published();
    await api.query("UPDATE users SET phone_number = '21912345678'");
    await api.query("UPDATE organizations SET cnpj = '11222333000181'");
    const [{ id: userId }] = await api.query<{ id: string }>(
      'SELECT id FROM users',
    );

    const body = JSON.stringify((await page()).body);

    for (const secret of [
      email,
      '21912345678',
      '11222333000181',
      organizationId,
      userId,
    ]) {
      expect(body).not.toContain(secret);
    }
  });
});
