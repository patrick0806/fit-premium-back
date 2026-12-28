import 'dotenv/config';

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const databaseUrl = new URL('postgresql://localhost');
databaseUrl.hostname = process.env.DATABASE_HOST ?? 'localhost';
databaseUrl.port = process.env.DATABASE_PORT ?? '5432';
databaseUrl.username = process.env.DATABASE_USER ?? '';
databaseUrl.password = process.env.DATABASE_PASSWORD ?? '';
databaseUrl.pathname = `/${process.env.DATABASE_NAME ?? ''}`;

if (!process.env.DATABASE_USER || !process.env.DATABASE_NAME) {
  throw new Error(
    'DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_NAME must be configured before running migrations.',
  );
}

const pool = new pg.Pool({ connectionString: databaseUrl.toString() });

try {
  const db = drizzle({ client: pool });
  const packagedMigrationsFolder = fileURLToPath(
    new URL('../migrations', import.meta.url),
  );
  const sourceMigrationsFolder = fileURLToPath(
    new URL('../src/config/database/migrations', import.meta.url),
  );
  const migrationsFolder = existsSync(packagedMigrationsFolder)
    ? packagedMigrationsFolder
    : sourceMigrationsFolder;

  await migrate(db, { migrationsFolder });
} finally {
  await pool.end();
}
