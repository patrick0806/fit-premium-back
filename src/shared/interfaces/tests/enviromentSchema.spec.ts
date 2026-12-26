import { describe, expect, it } from 'vitest';
import { EnviromentSchema } from '../enviromentVariables.interface';

const base = {
  NODE_ENV: 'dev',
  JWT_SECRET: 'a-secret-only-for-these-tests-32b',
  DATABASE_HOST: 'localhost',
  DATABASE_USER: 'user',
  DATABASE_PASSWORD: 'password',
  DATABASE_NAME: 'database',
  RESEND_API_KEY: 're_placeholder_key',
  MAIL_FROM: 'a@example.test',
  APP_URL: 'http://localhost:3000',
  CORS_ORIGIN: 'http://localhost:3000',
};
const S3 = {
  TRUST_PROXY: '1',
  APP_URL: 'https://app.example.test',
  CORS_ORIGIN: 'https://app.example.test',
  S3_BUCKET: 'bucket',
  S3_REGION: 'region',
  S3_ACCESS_KEY_ID: 'id',
  S3_SECRET_ACCESS_KEY: 'key',
  SUPPORT_EMAIL: 'suporte@example.test',
  MFA_ENCRYPTION_KEY: 'a-second-factor-key-for-the-tests-32b',
};
const FROM = '2027-01-15T00:00:00-03:00';

const refused = (env: object) =>
  EnviromentSchema.safeParse({ ...base, ...env }).error?.issues.map((issue) => issue.path[0]) ?? [];

describe('subscription configuration', () => {
  it.each([{}, { SUBSCRIPTION_ENFORCED_FROM: '' }])(
    'is off by default: %o',
    (env) => {
      expect(EnviromentSchema.parse({ ...base, ...env })).toMatchObject({
        SUBSCRIPTION_ENFORCED_FROM: '',
      });
    },
  );

  it('accepts blocking in development and refuses an instant that is not one', () => {
    expect(refused({ SUBSCRIPTION_ENFORCED_FROM: FROM })).toEqual([]);
    expect(refused({ SUBSCRIPTION_ENFORCED_FROM: 'amanhã' })).toEqual([
      'SUBSCRIPTION_ENFORCED_FROM',
    ]);
  });

  it.each(['hml', 'prod'])('refuses blocking in %s, with no payment provider', (stage) => {
    expect(refused({ ...S3, NODE_ENV: stage })).toEqual([]);
    expect(refused({ ...S3, NODE_ENV: stage, SUBSCRIPTION_ENFORCED_FROM: FROM })).toEqual([
      'SUBSCRIPTION_ENFORCED_FROM',
    ]);
  });

  it('simulates payments only outside deployed environments', () => {
    for (const stage of ['dev', 'test']) {
      expect(refused({ NODE_ENV: stage, PAYMENT_PROVIDER: 'mock' })).toEqual([]);
    }
    for (const stage of ['hml', 'prod']) {
      expect(refused({ ...S3, NODE_ENV: stage, PAYMENT_PROVIDER: 'mock' })).toEqual([
        'PAYMENT_PROVIDER',
      ]);
    }
    expect(refused({ PAYMENT_PROVIDER: 'stripe' })).toEqual(['PAYMENT_PROVIDER']);
  });
});

describe('signing secret', () => {
  const EXAMPLE = 'replace-with-a-random-secret-at-least-32-chars';

  it('needs 32 characters, and the refusal never shows the value', () => {
    const short = 'short-secret';
    const result = EnviromentSchema.safeParse({ ...base, JWT_SECRET: short });

    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(['JWT_SECRET']);
    expect(JSON.stringify(result.error?.issues)).not.toContain(short);
    expect(refused({ JWT_SECRET: 'x'.repeat(32) })).toEqual([]);
  });

  it('accepts the example value only outside published environments', () => {
    for (const stage of ['dev', 'test']) {
      expect(refused({ NODE_ENV: stage, JWT_SECRET: EXAMPLE })).toEqual([]);
    }
    for (const stage of ['hml', 'prod']) {
      expect(refused({ ...S3, NODE_ENV: stage, JWT_SECRET: EXAMPLE })).toEqual(['JWT_SECRET']);
    }
  });
});

describe('second-factor key', () => {
  it.each(['hml', 'prod'])('is required in %s', (stage) => {
    expect(refused({ ...S3, NODE_ENV: stage, MFA_ENCRYPTION_KEY: '' })).toEqual([
      'MFA_ENCRYPTION_KEY',
    ]);
  });

  it('is optional in development and never shown when too short', () => {
    expect(refused({})).toEqual([]);
    const result = EnviromentSchema.safeParse({
      ...base,
      MFA_ENCRYPTION_KEY: 'short-key',
    });

    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
      'MFA_ENCRYPTION_KEY',
    ]);
    expect(JSON.stringify(result.error?.issues)).not.toContain('short-key');
  });
});

describe('addresses of a published environment', () => {
  const deployed = (stage: string, env: object) =>
    refused({ ...S3, NODE_ENV: stage, ...env });

  it.each(['hml', 'prod'])('needs the proxies in front of %s', (stage) => {
    for (const TRUST_PROXY of [undefined, '', '0']) {
      expect(deployed(stage, { TRUST_PROXY })).toEqual(['TRUST_PROXY']);
    }
    expect(deployed(stage, { TRUST_PROXY: '2' })).toEqual([]);
  });

  it.each([
    'http://localhost:3000',
    'http://app.example.test',
    'https://app.example.test/',
    'https://app.example.test/painel',
  ])('refuses %s as the address of the links', (APP_URL) => {
    expect(deployed('prod', { APP_URL })).toEqual(['APP_URL']);
  });

  it('needs the links and the browser origin to agree', () => {
    const result = EnviromentSchema.safeParse({
      ...base,
      ...S3,
      NODE_ENV: 'prod',
      APP_URL: 'https://other.example.test',
    });

    expect(result.error?.issues[0].message).toContain('CORS_ORIGIN');
  });

  it('asks none of it in development', () => {
    expect(refused({ TRUST_PROXY: '0' })).toEqual([]);
  });
});
