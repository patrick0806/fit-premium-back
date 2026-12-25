import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => {
  api = await createTestApp();
  await api.reset();
});
afterAll(() => api.close());

describe('blocking turned off', () => {
  it('lets an organization with an ended trial operate', async () => {
    const { token } = await api.createOwner();
    await api.query(
      "UPDATE subscriptions SET trial_ends_at = now() - interval '1 day'",
    );

    expect((await api.request('GET', '/organization', { token })).status).toBe(
      200,
    );
    const current = await api.request('GET', '/organization/subscription', {
      token,
    });
    expect(current.body.blocked).toBe(false);
  });
});
