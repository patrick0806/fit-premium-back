import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { AuthMfaRepository } from '../../src/shared/repository/authMfa.repository';
import { createTestApp, type TestApp } from './support/app';

let api: TestApp;
beforeAll(async () => {
  api = await createTestApp();
  await api.reset();
});
afterAll(() => api.close());

/** The contract the library publishes for its stores, concurrency included. */
const cases = authenticationStoreContract(
  () => ({ mfa: api.app.get(AuthMfaRepository, { strict: false }) }),
  { contracts: ['mfa'], concurrent: true },
);

describe('second-factor store', () => {
  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    await c.run();
  });
});
