/**
 * Development only: sets plan, status and end of trial of a local organization,
 * to try the rules. It only writes values the rules already know, so there is no
 * bypass to remove later. It is not copied to the production image.
 */
import { parseArgs } from 'node:util';
import 'dotenv/config';
import pg from 'pg';

const STAGES = ['dev', 'test'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];
const PLANS = ['BASIC', 'STANDARD', 'BUSINESS'];
const STATUSES = ['TRIAL', 'ACTIVE', 'PAYMENT_PENDING', 'SUSPENDED', 'CANCELED', 'EXPIRED'];
const USAGE =
  'Usage: pnpm run dev:entitlement --email <owner> [--plan BASIC|STANDARD] ' +
  '[--plan BUSINESS --limit 80] ' +
  `[--status ${STATUSES.join('|')}] [--trial-ends-at 2027-01-08T12:00:00Z]`;

class Refused extends Error {}

function readArguments() {
  if (!STAGES.includes(process.env.NODE_ENV)) {
    throw new Refused('NODE_ENV must be "dev" or "test".');
  }
  if (!LOCAL_HOSTS.includes(process.env.DATABASE_HOST)) {
    throw new Refused('DATABASE_HOST must be a local database.');
  }
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      plan: { type: 'string' },
      limit: { type: 'string' },
      status: { type: 'string' },
      'trial-ends-at': { type: 'string' },
    },
  });
  const { email, plan, limit, status, 'trial-ends-at': trialEndsAt } = values;
  if (!email || (!plan && !status && !trialEndsAt)) {
    throw new Refused(USAGE);
  }
  if (plan !== undefined && !PLANS.includes(plan)) {
    throw new Refused(`Unknown plan "${plan}". ${USAGE}`);
  }
  if ((plan === 'BUSINESS') !== (limit !== undefined)) {
    throw new Refused(`BUSINESS, and only it, takes a --limit. ${USAGE}`);
  }
  if (limit !== undefined && !(/^\d{1,5}$/.test(limit) && +limit >= 1 && +limit <= 10000)) {
    throw new Refused(`Invalid limit "${limit}". ${USAGE}`);
  }
  if (status !== undefined && !STATUSES.includes(status)) {
    throw new Refused(`Unknown status "${status}". ${USAGE}`);
  }
  if (
    trialEndsAt !== undefined &&
    (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(trialEndsAt) ||
      Number.isNaN(Date.parse(trialEndsAt)))
  ) {
    throw new Refused(`Invalid date "${trialEndsAt}". ${USAGE}`);
  }
  return {
    email: email.trim().normalize('NFC').toLowerCase(),
    plan,
    limit: limit === undefined ? undefined : Number(limit),
    status,
    trialEndsAt,
  };
}

const describe = (row) =>
  `plan=${row.plan}${row.custom_student_limit ? ` limit=${row.custom_student_limit}` : ''} status=${row.status} trialEndsAt=${row.trial_ends_at.toISOString()}`;

async function apply(client, { email, plan, limit, status, trialEndsAt }) {
  // Same lock as the seat operations, so the count cannot change under us.
  const { rows: [current] } = await client.query(
    `SELECT s.*, o.name AS organization_name
       FROM users u
       JOIN organizations o ON o.id = u.organization_id
       JOIN subscriptions s ON s.organization_id = o.id
      WHERE u.email = $1 AND u.role = 'USER'
        FOR UPDATE OF s`,
    [email],
  );
  if (!current) {
    throw new Refused('No organization owner has this email.');
  }
  if (plan) {
    // Shared lock, so the catalog cannot shrink under us.
    const { rows: catalog } = await client.query(
      'SELECT code, student_limit FROM plans ORDER BY code FOR SHARE',
    );
    const seats = limit ?? catalog.find((row) => row.code === plan).student_limit;
    const { rows: [{ active }] } = await client.query(
      `SELECT count(*)::int AS active FROM students
        WHERE organization_id = $1 AND status = 'ACTIVE'`,
      [current.organization_id],
    );
    if (active > seats) {
      throw new Refused(
        `${plan} allows ${seats} active students and there are ${active}. Suspend some first.`,
      );
    }
  }
  const { rows: [updated] } = await client.query(
    `UPDATE subscriptions
        SET plan = coalesce($2::subscription_plan, plan),
            custom_student_limit = CASE WHEN $2::text IS NULL THEN custom_student_limit ELSE $5::int END,
            custom_price_cents = CASE WHEN $2::text IS NULL THEN custom_price_cents END,
            status = coalesce($3, status),
            trial_ends_at = coalesce($4, trial_ends_at), updated_at = now()
      WHERE id = $1 RETURNING *`,
    [current.id, plan ?? null, status ?? null, trialEndsAt ?? null, limit ?? null],
  );
  return { organization: current.organization_name, before: current, after: updated };
}

async function main() {
  const change = readArguments();
  const client = new pg.Client({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    const { organization, before, after } = await apply(client, change);
    await client.query('COMMIT');
    console.log(`Database "${process.env.DATABASE_NAME}", organization "${organization}"`);
    console.log(`before: ${describe(before)}`);
    console.log(`after:  ${describe(after)}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Refused || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error);
  process.exitCode = 1;
}
