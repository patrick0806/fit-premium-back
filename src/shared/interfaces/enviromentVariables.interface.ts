import z from 'zod';

export enum EnviromentStage {
  DEVELOPMENT = 'dev',
  PRODUCTION = 'prod',
  TEST = 'test',
  HML = 'hml',
}

export interface EnviromentVariables {
  NODE_ENV: EnviromentStage;
  PORT: number;
  JWT_SECRET: string;
  DATABASE_HOST: string;
  DATABASE_PORT: number;
  DATABASE_USER: string;
  DATABASE_PASSWORD: string;
  DATABASE_NAME: string;
  RESEND_API_KEY: string;
  MAIL_FROM: string;
  APP_URL: string;
  CORS_ORIGIN: string;
  TRUST_PROXY?: number;
  /** File storage, required in `hml` and `prod` only. */
  S3_BUCKET?: string;
  S3_REGION?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_ENDPOINT?: string;
  S3_FORCE_PATH_STYLE?: boolean | '';
  /** ISO instant from which ended accounts are blocked. Empty: blocking off. */
  SUBSCRIPTION_ENFORCED_FROM?: string;
  /** Deletes accounts past retention. Off by default. */
  ACCOUNT_DELETION_ENABLED?: boolean;
  /** `mock` simulates payments, in `dev` and `test` only. Empty: none. */
  PAYMENT_PROVIDER?: '' | 'mock';
}

/** Browser origin allowed to call the API: scheme, host and port only. */
const corsOriginSchema = z.url().refine(
  (value) => {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    );
  },
  'CORS_ORIGIN must be an origin such as https://app.example.com, without path, query or credentials',
);

const S3_REQUIRED = [
  'S3_BUCKET',
  'S3_REGION',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
] as const;

const environmentFields = z.object({
  NODE_ENV: z.enum([
    EnviromentStage.DEVELOPMENT,
    EnviromentStage.PRODUCTION,
    EnviromentStage.HML,
    EnviromentStage.TEST,
  ]),
  PORT: z.coerce.number().default(3005),
  JWT_SECRET: z.string().min(6).max(100),
  DATABASE_HOST: z.string().min(2).max(100),
  DATABASE_PORT: z.coerce.number().min(1).max(65535).default(5432),
  DATABASE_USER: z.string().min(2).max(400),
  DATABASE_PASSWORD: z.string().min(6).max(400),
  DATABASE_NAME: z.string().min(2).max(400),
  RESEND_API_KEY: z.string().min(10).max(400),
  MAIL_FROM: z.string().min(3).max(255),
  APP_URL: z.url(),
  CORS_ORIGIN: corsOriginSchema,
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).optional(),
  S3_BUCKET: z.string().max(63).optional(),
  S3_REGION: z.string().max(64).optional(),
  S3_ACCESS_KEY_ID: z.string().max(255).optional(),
  S3_SECRET_ACCESS_KEY: z.string().max(255).optional(),
  S3_ENDPOINT: z.union([z.literal(''), z.url()]).optional(),
  // Empty as in `.env.example` means not set.
  S3_FORCE_PATH_STYLE: z.union([z.literal(''), z.stringbool()]).optional(),
  SUBSCRIPTION_ENFORCED_FROM: z
    .union([z.literal(''), z.iso.datetime({ offset: true })])
    .default(''),
  ACCOUNT_DELETION_ENABLED: z
    .union([z.literal('').transform(() => false), z.stringbool()])
    .default(false),
  PAYMENT_PROVIDER: z.enum(['', 'mock']).default(''),
});

/**
 * Deployed environments keep files in a bucket, and cannot block accounts while
 * there is no payment provider: nobody could renew. Deletion needs blocking.
 */
export const EnviromentSchema = environmentFields.superRefine((env, context) => {
  const refuse = (name: string, message: string) =>
    context.addIssue({ code: 'custom', path: [name], message: `${name} ${message}` });

  if (env.ACCOUNT_DELETION_ENABLED && !env.SUBSCRIPTION_ENFORCED_FROM) {
    refuse('ACCOUNT_DELETION_ENABLED', 'requires SUBSCRIPTION_ENFORCED_FROM');
  }
  if (env.NODE_ENV !== EnviromentStage.PRODUCTION && env.NODE_ENV !== EnviromentStage.HML) {
    return;
  }
  if (env.PAYMENT_PROVIDER === 'mock') {
    refuse('PAYMENT_PROVIDER', 'cannot be simulated in a deployed environment');
  }
  if (env.SUBSCRIPTION_ENFORCED_FROM) {
    refuse('SUBSCRIPTION_ENFORCED_FROM', 'must be empty while there is no payment provider');
  }
  for (const name of S3_REQUIRED) {
    if (!env[name]) {
      refuse(name, 'is required');
    }
  }
});
