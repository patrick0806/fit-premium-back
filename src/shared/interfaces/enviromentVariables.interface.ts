import z from 'zod';

export enum EnviromentStage {
  DEVELOPMENT = 'dev',
  PRODUCTION = 'prod',
  TEST = 'test',
  HML = 'hml',
}

/** Browser origin allowed to call the API: scheme, host and port only. */
const corsOriginSchema = z.url().refine((value) => {
  const url = new URL(value);
  return (
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    url.pathname === '/' &&
    !url.search &&
    !url.hash &&
    !url.username &&
    !url.password
  );
}, 'CORS_ORIGIN must be an origin such as https://app.example.com, without path, query or credentials');

const isHttpsOrigin = (value: string) => {
  const url = new URL(value);
  return url.protocol === 'https:' && url.origin === value;
};

const S3_REQUIRED = [
  'S3_BUCKET',
  'S3_REGION',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
] as const;

/** The one in `.env.example`: public, so it signs nothing once published. */
const EXAMPLE_JWT_SECRET = 'replace-with-a-random-secret-at-least-32-chars';

/** `X-Forwarded-Port` is the port of the server, not the one of the client. */
const clientPortHeaderSchema = z
  .string()
  .regex(/^[A-Za-z0-9-]{0,64}$/)
  .refine((name) => name.toLowerCase() !== 'x-forwarded-port');

const DATABASE_PARTS = [
  'DATABASE_HOST',
  'DATABASE_USER',
  'DATABASE_PASSWORD',
  'DATABASE_NAME',
] as const;

const databaseUrlSchema = z.union([
  z.literal(''),
  z.url({ protocol: /^postgres(ql)?$/ }),
]);

const environmentFields = z.object({
  NODE_ENV: z.enum([
    EnviromentStage.DEVELOPMENT,
    EnviromentStage.PRODUCTION,
    EnviromentStage.HML,
    EnviromentStage.TEST,
  ]),
  PORT: z.coerce.number().default(3005),
  JWT_SECRET: z.string().min(32).max(100),
  MFA_ENCRYPTION_KEY: z
    .union([z.literal(''), z.string().min(32).max(100)])
    .optional(),
  // A whole URL (Neon) replaces the parts below, which are then optional.
  DATABASE_URL: databaseUrlSchema.optional(),
  DATABASE_URL_UNPOOLED: databaseUrlSchema.optional(),
  DATABASE_HOST: z.string().min(2).max(100).optional(),
  DATABASE_PORT: z.coerce.number().min(1).max(65535).default(5432),
  DATABASE_USER: z.string().min(2).max(400).optional(),
  DATABASE_PASSWORD: z.string().min(6).max(400).optional(),
  DATABASE_NAME: z.string().min(2).max(400).optional(),
  RESEND_API_KEY: z.string().min(10).max(400),
  MAIL_FROM: z.string().min(3).max(255),
  SUPPORT_EMAIL: z.union([z.literal(''), z.email()]).optional(),
  APP_URL: z.url(),
  CORS_ORIGIN: corsOriginSchema,
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).optional(),
  CLIENT_PORT_HEADER: clientPortHeaderSchema.optional(),
  S3_BUCKET: z.string().max(63).optional(),
  S3_REGION: z.string().max(64).optional(),
  S3_ACCESS_KEY_ID: z.string().max(255).optional(),
  S3_SECRET_ACCESS_KEY: z.string().max(255).optional(),
  S3_ENDPOINT: z.union([z.literal(''), z.url()]).optional(),
  // Empty as in `.env.example` means not set.
  S3_FORCE_PATH_STYLE: z.union([z.literal(''), z.stringbool()]).optional(),
  PAYMENT_PROVIDER: z.enum(['', 'mock']).default(''),
});

/**
 * Deployed environments keep files in a bucket and cannot simulate payments.
 */
export const EnviromentSchema = environmentFields.superRefine(
  (env, context) => {
    const refuse = (name: string, message: string) =>
      context.addIssue({
        code: 'custom',
        path: [name],
        message: `${name} ${message}`,
      });

    if (!env.DATABASE_URL && !env.DATABASE_URL_UNPOOLED) {
      for (const name of DATABASE_PARTS) {
        if (!env[name]) {
          refuse(name, 'is required without DATABASE_URL');
        }
      }
    }

    if (
      env.NODE_ENV !== EnviromentStage.PRODUCTION &&
      env.NODE_ENV !== EnviromentStage.HML
    ) {
      return;
    }
    if (env.JWT_SECRET === EXAMPLE_JWT_SECRET) {
      refuse(
        'JWT_SECRET',
        'cannot be the example value in a deployed environment',
      );
    }
    if (env.PAYMENT_PROVIDER === 'mock') {
      refuse(
        'PAYMENT_PROVIDER',
        'cannot be simulated in a deployed environment',
      );
    }
    for (const name of [
      ...S3_REQUIRED,
      'SUPPORT_EMAIL',
      'MFA_ENCRYPTION_KEY',
    ] as const) {
      if (!env[name]) {
        refuse(name, 'is required');
      }
    }
    // Without it every client shares the address of the proxy, and its limits.
    if (!env.TRUST_PROXY) {
      refuse(
        'TRUST_PROXY',
        'must be the number of proxies in front of the API, at least 1',
      );
    }
    // Every link sent by email is built from it.
    if (!isHttpsOrigin(env.APP_URL)) {
      refuse(
        'APP_URL',
        'must be an https origin, without path or trailing slash',
      );
    } else if (env.APP_URL !== new URL(env.CORS_ORIGIN).origin) {
      refuse('APP_URL', 'and CORS_ORIGIN must be the same address');
    }
  },
);
