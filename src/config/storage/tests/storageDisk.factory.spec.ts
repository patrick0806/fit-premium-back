import { describe, expect, it } from 'vitest';
import { InMemoryDisk, LocalDisk, S3Disk } from '@nestjs/storage';
import { EnviromentSchema } from '@shared/interfaces/enviromentVariables.interface';
import { createStorageDisk } from '../storageDisk.factory';

const base = {
  JWT_SECRET: 'a-secret-only-for-these-tests-32b',
  DATABASE_HOST: 'localhost',
  DATABASE_USER: 'user',
  DATABASE_PASSWORD: 'password',
  DATABASE_NAME: 'database',
  RESEND_API_KEY: 're_placeholder_key',
  MAIL_FROM: 'noreply@example.test',
  SUPPORT_EMAIL: 'suporte@example.test',
  APP_URL: 'http://localhost:3000',
  CORS_ORIGIN: 'http://localhost:3000',
};
const bucket = {
  TRUST_PROXY: '1',
  APP_URL: 'https://app.example.test',
  CORS_ORIGIN: 'https://app.example.test',
  S3_BUCKET: 'logos',
  S3_REGION: 'us-east-1',
  S3_ACCESS_KEY_ID: 'test-key-id',
  S3_SECRET_ACCESS_KEY: 'test-secret',
  MFA_ENCRYPTION_KEY: 'a-second-factor-key-for-the-tests-32b',
};

describe('file storage configuration', () => {
  it.each(['dev', 'test'])('needs no bucket in %s', (NODE_ENV) => {
    expect(EnviromentSchema.safeParse({ ...base, NODE_ENV }).success).toBe(true);
  });

  it('accepts the empty values of .env.example', () => {
    const empty = Object.fromEntries(
      [...Object.keys(bucket).filter((name) => name.startsWith('S3_')), 'S3_ENDPOINT', 'S3_FORCE_PATH_STYLE'].map((name) => [name, '']),
    );
    expect(EnviromentSchema.safeParse({ ...base, ...empty, NODE_ENV: 'dev' }).success).toBe(true);
  });

  it.each(['hml', 'prod'])('needs every bucket variable in %s', (NODE_ENV) => {
    expect(EnviromentSchema.safeParse({ ...base, ...bucket, NODE_ENV }).success).toBe(true);
    for (const name of Object.keys(bucket).filter((key) => key.startsWith('S3_'))) {
      const result = EnviromentSchema.safeParse({ ...base, ...bucket, NODE_ENV, [name]: '' });
      expect(result.success, name).toBe(false);
    }
  });

  it.each([
    ['dev', LocalDisk],
    ['test', InMemoryDisk],
    ['hml', S3Disk],
    ['prod', S3Disk],
  ])('uses the disk of %s', (NODE_ENV, disk) => {
    const env: Record<string, string> = { ...bucket, NODE_ENV };
    expect(createStorageDisk((name) => env[name])).toBeInstanceOf(disk);
  });
});
