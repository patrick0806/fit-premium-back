import 'dotenv/config';

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { databaseUrl } from './databaseUrl.mjs';

const pool = new pg.Pool({ connectionString: databaseUrl() });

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
