import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { assertTestDatabase } from './testDatabase';

// Runs before the application is imported: it reads the environment on load.
// The connection (host, port, user, password) comes from `.env` or the shell.
const database = process.env.TEST_DATABASE_NAME || 'premiumfit_test';
assertTestDatabase(database);

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_NAME: database,
  // The tests erase data: never through a URL from the shell or from `.env`.
  DATABASE_URL: '',
  DATABASE_URL_UNPOOLED: '',
  JWT_SECRET: 'integration-tests-only-secret-32-bytes!',
  MFA_ENCRYPTION_KEY: 'integration-tests-only-mfa-key-32-bytes!',
  APP_URL: 'http://localhost:3000',
  CORS_ORIGIN: 'http://localhost:3000',
  RESEND_API_KEY: 'not-used-in-tests',
  MAIL_FROM: 'Premium Fit <nao-responda@example.com>',
  TRUST_PROXY: '0',
  PAYMENT_PROVIDER: '',
});

const pool = new pg.Pool({
  host: process.env.DATABASE_HOST ?? 'localhost',
  port: Number(process.env.DATABASE_PORT ?? 5432),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database,
});
try {
  await migrate(drizzle({ client: pool }), {
    migrationsFolder: fileURLToPath(
      new URL('../../../src/config/database/migrations', import.meta.url),
    ),
  });
} finally {
  await pool.end();
}
