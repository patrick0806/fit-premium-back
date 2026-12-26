/** Database and storage for the operator commands, from the environment. */
import 'dotenv/config';

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

export async function connect() {
  if (!process.env.DATABASE_USER || !process.env.DATABASE_NAME) {
    throw new Error(
      'DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_NAME must be configured.',
    );
  }
  const client = new pg.Pool({
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  return { db: drizzle({ client }), end: () => client.end() };
}
