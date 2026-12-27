type Environment = Record<string, string | undefined>;

/**
 * A whole URL (Neon, in production) wins over the `DATABASE_*` parts (local).
 * The direct URL comes first: the pooler refuses the session limits.
 * `scripts/databaseUrl.mjs` follows the same rule for the commands.
 */
export function databaseConnectionString(env: Environment = process.env) {
  const whole = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  if (whole) {
    const url = new URL(whole);
    // What `pg` 8 already does with `require`, without its deprecation warning.
    if (url.searchParams.get('sslmode') === 'require') {
      url.searchParams.set('sslmode', 'verify-full');
    }
    return url.toString();
  }

  const url = new URL('postgresql://localhost');
  url.hostname = env.DATABASE_HOST ?? 'localhost';
  url.port = env.DATABASE_PORT ?? '5432';
  url.username = env.DATABASE_USER ?? '';
  url.password = env.DATABASE_PASSWORD ?? '';
  url.pathname = `/${env.DATABASE_NAME ?? ''}`;
  return url.toString();
}
