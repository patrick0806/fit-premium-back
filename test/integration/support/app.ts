import { LEGAL_VERSIONS } from '@shared/constants';
import { MailTransport, InMemoryMailTransport } from '@nestjs/mail';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { expect, vi } from 'vitest';
import { AppModule } from '../../../src/app.module';
import {
  configureApp,
  createHttpAdapter,
} from '../../../src/config/app/configureApp';
import {
  REFRESH_COOKIE_NAME,
  STUDENT_REFRESH_COOKIE_NAME,
} from '../../../src/shared/utils/refreshCookie.util';
import { assertTestDatabase } from './testDatabase';

export const PASSWORD = 'senha-forte-123';

export interface RequestOptions {
  body?: object;
  token?: string;
  refresh?: string;
  studentRefresh?: string;
  headers?: Record<string, string>;
  ip?: string;
}

let lastIp = 0;
/** A new origin per request, so rate limits only apply where a test fixes the IP. */
const nextIp = () =>
  `10.${(++lastIp >> 16) & 255}.${(lastIp >> 8) & 255}.${lastIp & 255}`;

export async function createTestApp() {
  assertTestDatabase(process.env.DATABASE_NAME);
  const mailbox = new InMemoryMailTransport();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailTransport)
    .useValue(mailbox)
    .compile();
  const app = module.createNestApplication<NestFastifyApplication>(
    createHttpAdapter(),
    {
      rawBody: true,
    },
  );
  await configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  const pool = new pg.Pool({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });

  async function request(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    options: RequestOptions = {},
  ) {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method,
        url: `/api/v1${path}`,
        remoteAddress: options.ip ?? nextIp(),
        payload: options.body,
        headers: {
          origin: process.env.CORS_ORIGIN!,
          ...(options.token && { authorization: `Bearer ${options.token}` }),
          ...((options.refresh || options.studentRefresh) && {
            cookie: [
              options.refresh && `${REFRESH_COOKIE_NAME}=${options.refresh}`,
              options.studentRefresh &&
                `${STUDENT_REFRESH_COOKIE_NAME}=${options.studentRefresh}`,
            ]
              .filter(Boolean)
              .join('; '),
          }),
          ...options.headers,
        },
      });
    return {
      status: response.statusCode,
      body: response.body ? JSON.parse(response.body) : undefined,
      refresh: response.cookies.find(
        (cookie) => cookie.name === REFRESH_COOKIE_NAME,
      )?.value,
      studentRefresh: response.cookies.find(
        (cookie) => cookie.name === STUDENT_REFRESH_COOKIE_NAME,
      )?.value,
      cookies: Object.fromEntries(
        response.cookies.map((cookie) => [cookie.name, cookie.value]),
      ),
    };
  }

  /** Sends a file as `multipart/form-data`, the way a browser does. */
  async function upload(
    token: string,
    file: Buffer,
    type = 'image/png',
    name = 'a.png',
    path = '/organization/brand/images',
  ) {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(file)], { type }), name);
    const encoded = new Response(form);
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url: `/api/v1${path}`,
        remoteAddress: nextIp(),
        payload: Buffer.from(await encoded.arrayBuffer()),
        headers: {
          origin: process.env.CORS_ORIGIN!,
          authorization: `Bearer ${token}`,
          'content-type': encoded.headers.get('content-type')!,
        },
      });
    return { status: response.statusCode, body: JSON.parse(response.body) };
  }

  /** For answers that are not JSON, such as an image. */
  async function download(path: string) {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'GET',
        url: `/api/v1${path}`,
        remoteAddress: nextIp(),
      });
    return {
      status: response.statusCode,
      headers: response.headers,
      data: response.rawPayload,
    };
  }

  /** Uses a signed address, as a browser would with the one of the bucket. */
  async function signed(
    method: 'GET' | 'PUT',
    url: string,
    headers: Record<string, string> = {},
    payload?: Buffer,
  ) {
    const { pathname, search } = new URL(url);
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method,
        url: pathname + search,
        remoteAddress: nextIp(),
        headers: { origin: process.env.CORS_ORIGIN!, ...headers },
        payload,
      });
    return {
      status: response.statusCode,
      headers: response.headers,
      data: response.rawPayload,
    };
  }

  /** Mail can be sent after the response, as in the password reset. */
  async function linkToken(email: string, path: string): Promise<string> {
    const mail = await vi.waitFor(() => {
      const found = mailbox
        .filter({ to: email })
        .filter((m) => m.links.some((l) => l.includes(path)));
      expect(found.length).toBeGreaterThan(0);
      return found.at(-1)!;
    });
    return mail.link(path).searchParams.get('token')!;
  }

  const signUpBody = (extra: object = {}) => ({
    name: 'Ana Souza',
    organizationName: 'Ana Souza Personal',
    email: 'ana@example.com',
    password: PASSWORD,
    termsAccepted: true,
    termsVersion: LEGAL_VERSIONS.TERMS,
    privacyAcknowledged: true,
    privacyVersion: LEGAL_VERSIONS.PRIVACY_POLICY,
    ...extra,
  });

  /**
   * Signs up an owner, verified unless told otherwise. The account is moved to
   * the Basic plan, so a test has seats to work with; `plan: 'FREE'` keeps it
   * as the sign-up leaves it.
   */
  async function createOwner(
    extra: { email?: string; [field: string]: unknown } = {},
    verified = true,
    { plan = 'BASIC' }: { plan?: 'FREE' | 'BASIC' } = {},
  ) {
    const body = signUpBody(extra);
    const response = await request('POST', '/auth/sign-up', { body });
    expect(response.status).toBe(201);
    if (plan === 'BASIC') {
      await pool.query(
        `UPDATE subscriptions s SET plan = 'BASIC', status = 'ACTIVE'
           FROM users u
          WHERE u.organization_id = s.organization_id AND u.email = lower($1)`,
        [body.email],
      );
    }
    if (verified) {
      const token = await linkToken(body.email, '/verificar-email');
      await request('POST', '/auth/mail/verify', { body: { token } });
    }
    return {
      email: body.email,
      token: response.body.accessToken as string,
      refresh: response.refresh!,
    };
  }

  const query = async <T extends pg.QueryResultRow>(
    text: string,
    values: unknown[] = [],
  ) => (await pool.query<T>(text, values)).rows;

  async function reset() {
    await pool.query(
      'TRUNCATE exercises, exercise_media, organizations, users, subscriptions, legal_acceptances, auth_refresh_tokens, auth_refresh_token_families, auth_email_tokens, auth_mfa_totp, auth_mfa_recovery_codes, auth_mfa_failures, platform_audit_events, access_records, catalog_removed_keys, data_deletion_requests CASCADE',
    );
    // The catalog comes from a migration: back to its initial values.
    await pool.query(
      `UPDATE plans SET price_cents = CASE code WHEN 'FREE' THEN 0 WHEN 'BASIC' THEN 3990 ELSE 7990 END,
                        student_limit = CASE code WHEN 'FREE' THEN 1 WHEN 'BASIC' THEN 10 ELSE 30 END`,
    );
    mailbox.clear();
  }

  async function close() {
    await app.close();
    await pool.end();
  }

  return {
    app,
    mailbox,
    request,
    upload,
    download,
    signed,
    linkToken,
    signUpBody,
    createOwner,
    query,
    reset,
    close,
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
