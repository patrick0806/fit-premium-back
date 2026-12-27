/** The rule of `src/config/database/connectionString.ts`, for the commands. */
export function databaseUrl(env = process.env) {
  const whole = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  if (whole) {
    const url = new URL(whole);
    if (url.searchParams.get('sslmode') === 'require') {
      url.searchParams.set('sslmode', 'verify-full');
    }
    return url.toString();
  }

  if (!env.DATABASE_USER || !env.DATABASE_NAME) {
    throw new Error(
      'DATABASE_URL, or DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_NAME, must be configured.',
    );
  }
  const url = new URL('postgresql://localhost');
  url.hostname = env.DATABASE_HOST ?? 'localhost';
  url.port = env.DATABASE_PORT ?? '5432';
  url.username = env.DATABASE_USER;
  url.password = env.DATABASE_PASSWORD ?? '';
  url.pathname = `/${env.DATABASE_NAME}`;
  return url.toString();
}
