import 'dotenv/config';

import { defineConfig } from 'drizzle-kit';

import { databaseConnectionString } from './src/config/database/connectionString';

export default defineConfig({
  schema: './src/config/database/schema/index.ts',
  out: './src/config/database/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseConnectionString(),
  },
  strict: true,
  verbose: true,
});
