import { describe, expect, it } from 'vitest';
import { databaseUrl } from '../../../../scripts/databaseUrl.mjs';
import { databaseConnectionString } from '../connectionString';

const parts = {
  DATABASE_HOST: 'localhost',
  DATABASE_USER: 'user',
  DATABASE_PASSWORD: 'p@ss word',
  DATABASE_NAME: 'app',
};
const pooled = 'postgresql://u:p@db-pooler.example.test/app?sslmode=require';
const direct = 'postgresql://u:p@db.example.test/app?sslmode=require';

describe.each([
  ['application', databaseConnectionString],
  ['commands', databaseUrl],
])('database connection of the %s', (_name, build) => {
  it('is built from the parts without a URL', () => {
    expect(build({ ...parts, DATABASE_URL: '' })).toBe(
      'postgresql://user:p%40ss%20word@localhost:5432/app',
    );
  });

  it('prefers the direct URL, then the other, to the parts', () => {
    const both = { ...parts, DATABASE_URL: pooled };

    expect(build(both)).toContain('@db-pooler.example.test/app');
    expect(build({ ...both, DATABASE_URL_UNPOOLED: direct })).toBe(
      'postgresql://u:p@db.example.test/app?sslmode=verify-full',
    );
  });
});
