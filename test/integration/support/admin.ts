import { PasswordHasher } from '@nestjs/authentication';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { expect } from 'vitest';
import {
  base32Decode,
  hotp,
} from '../../../node_modules/@nestjs/authentication/dist/mfa/otp.util.js';
import { AdminOperatorRepository } from '../../../src/modules/platformAdmin/operator/adminOperator.repository';
import { AdminOperatorService } from '../../../src/modules/platformAdmin/operator/adminOperator.service';
import { ADMIN_REFRESH_COOKIE_NAME } from '../../../src/shared/utils/refreshCookie.util';
import type { TestApp } from './app';

export const EMAIL = 'admin@example.com';
export const OWN_PASSWORD = 'minha-senha-de-admin';

/** The code an authenticator shows, `offset` periods from now. */
export const totp = (secret: string, offset = 0) =>
  hotp(base32Decode(secret), Math.floor(Date.now() / 1000 / 30) + offset, 6);

export async function withOperator<T>(
  work: (operator: AdminOperatorService) => Promise<T>,
): Promise<T> {
  const pool = new pg.Pool({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  try {
    return await work(
      new AdminOperatorService(
        new AdminOperatorRepository(drizzle({ client: pool })),
        new PasswordHasher(),
      ),
    );
  } finally {
    await pool.end();
  }
}

/**
 * Creates an administrator as the operator does and goes through the first
 * access over HTTP, ending signed in.
 */
export async function enrollAdmin(api: TestApp, email = EMAIL) {
  const temporary = await withOperator((o) => o.create(email, 'Ada Admin'));
  const first = await api.request('POST', '/admin/auth/sign-in', {
    body: { email, password: temporary },
  });
  expect(first.body).toMatchObject({ setupRequired: true });
  const setupToken = first.body.accessToken as string;
  const beforeSetup = await api.request('GET', '/admin/auth/me', {
    token: setupToken,
  });
  const enrolled = await api.request('POST', '/admin/auth/mfa/enroll', {
    token: setupToken,
  });
  const secret = enrolled.body.secret as string;
  const confirmed = await api.request('POST', '/admin/auth/mfa/confirm', {
    token: setupToken,
    // The previous period, so that the sign-in can use the current one.
    body: { code: totp(secret, -1), password: OWN_PASSWORD },
  });
  expect(confirmed.status).toBe(200);
  const signedIn = await api.request('POST', '/admin/auth/sign-in', {
    body: { email, password: OWN_PASSWORD, code: totp(secret) },
  });
  expect(signedIn.status).toBe(200);
  const token = signedIn.body.accessToken as string;
  const me = await api.request('GET', '/admin/auth/me', { token });
  return {
    token,
    cookie: signedIn.cookies[ADMIN_REFRESH_COOKIE_NAME],
    secret,
    recoveryCodes: confirmed.body.recoveryCodes as string[],
    setupStatuses: { beforeSetup: beforeSetup.status, me: me.status },
  };
}
