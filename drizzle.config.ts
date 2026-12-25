import 'dotenv/config';

import { defineConfig } from 'drizzle-kit';

const databaseUrl = new URL('postgresql://localhost');
databaseUrl.hostname = process.env.DATABASE_HOST ?? 'localhost';
databaseUrl.port = process.env.DATABASE_PORT ?? '5432';
databaseUrl.username = process.env.DATABASE_USER ?? '';
databaseUrl.password = process.env.DATABASE_PASSWORD ?? '';
databaseUrl.pathname = `/${process.env.DATABASE_NAME ?? ''}`;

export default defineConfig({
  schema: './src/config/database/schema/index.ts',
  out: './src/config/database/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl.toString(),
  },
  strict: true,
  verbose: true,
});
