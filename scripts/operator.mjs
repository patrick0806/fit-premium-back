/** Database and storage for the operator commands, from the environment. */
import 'dotenv/config';

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { databaseUrl } from './databaseUrl.mjs';

export async function connect() {
  const client = new pg.Pool({ connectionString: databaseUrl() });
  return { db: drizzle({ client }), end: () => client.end() };
}
