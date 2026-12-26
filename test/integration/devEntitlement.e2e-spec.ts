import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';

const script = fileURLToPath(
  new URL('../../scripts/dev-entitlement.mjs', import.meta.url),
);
const run = promisify(execFile);

/** From another folder, so no `.env` fills in what the test leaves out. */
async function entitlement(
  args: string[],
  env: Record<string, string | undefined> = {},
) {
  try {
    const { stdout } = await run(process.execPath, [script, ...args], {
      cwd: tmpdir(),
      env: { ...process.env, ...env },
    });
    return { ok: true, output: stdout };
  } catch (error) {
    return { ok: false, output: (error as { stderr: string }).stderr };
  }
}

const EMAIL = ['--email', 'ana@example.com'];

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  await api.createOwner();
});
afterAll(() => api.close());

const subscription = async () =>
  (
    await api.query(
      'SELECT plan, status, trial_ends_at, updated_at FROM subscriptions',
    )
  )[0];

const addActiveStudents = (total: number) =>
  api.query(
    `INSERT INTO students (organization_id, name, email, status)
     SELECT o.id, 'Aluno', 'aluno' || n || '@example.com', 'ACTIVE'
       FROM organizations o, generate_series(1, $1) n`,
    [total],
  );

describe('dev:entitlement', () => {
  it('sets plan, status and end of trial, showing before and after', async () => {
    const result = await entitlement([
      ...EMAIL,
      '--plan',
      'STANDARD',
      '--status',
      'EXPIRED',
      '--trial-ends-at',
      '2027-01-01T00:00:00Z',
    ]);

    expect(result.ok).toBe(true);
    expect(result.output).toContain('before: plan=BASIC status=TRIAL');
    expect(result.output).toContain('after:  plan=STANDARD status=EXPIRED');
    expect(await subscription()).toMatchObject({
      plan: 'STANDARD',
      status: 'EXPIRED',
      trial_ends_at: new Date('2027-01-01T00:00:00Z'),
    });
  });

  it('downgrades when the active students fit', async () => {
    await entitlement([...EMAIL, '--plan', 'STANDARD']);
    await addActiveStudents(10);

    expect((await entitlement([...EMAIL, '--plan', 'BASIC'])).ok).toBe(true);
    expect(await subscription()).toMatchObject({ plan: 'BASIC' });
  });

  it.each([
    [
      'without NODE_ENV',
      [...EMAIL, '--status', 'ACTIVE'],
      { NODE_ENV: undefined },
    ],
    ['in hml', [...EMAIL, '--status', 'ACTIVE'], { NODE_ENV: 'hml' }],
    ['in prod', [...EMAIL, '--status', 'ACTIVE'], { NODE_ENV: 'prod' }],
    [
      'on a remote database',
      [...EMAIL, '--status', 'ACTIVE'],
      { DATABASE_HOST: 'db.example.com' },
    ],
    [
      'for an unknown email',
      ['--email', 'no@example.com', '--status', 'ACTIVE'],
      {},
    ],
    ['with an unknown plan', [...EMAIL, '--plan', 'GOLD'], {}],
    ['with Business without a limit', [...EMAIL, '--plan', 'BUSINESS'], {}],
    ['with a limit out of Business', [...EMAIL, '--plan', 'BASIC', '--limit', '5'], {}],
    ['with an unknown status', [...EMAIL, '--status', 'FREE'], {}],
    ['with an invalid date', [...EMAIL, '--trial-ends-at', 'amanhã'], {}],
    ['with an unknown option', [...EMAIL, '--limit', '99'], {}],
    ['with nothing to change', EMAIL, {}],
  ])('refuses to run %s', async (_case, args, env) => {
    const before = await subscription();

    const result = await entitlement(args, env);

    expect(result.ok).toBe(false);
    expect(result.output).not.toBe('');
    expect(await subscription()).toEqual(before);
  });

  it('sets and leaves Business with its own limit', async () => {
    const business = [...EMAIL, '--plan', 'BUSINESS', '--limit', '80'];
    const limit = () =>
      api.query('SELECT custom_student_limit FROM subscriptions');

    expect((await entitlement(business)).ok).toBe(true);
    expect(await limit()).toEqual([{ custom_student_limit: 80 }]);
    expect((await entitlement([...EMAIL, '--status', 'ACTIVE'])).ok).toBe(true);
    expect(await limit()).toEqual([{ custom_student_limit: 80 }]);
    expect((await entitlement([...EMAIL, '--plan', 'BASIC'])).ok).toBe(true);
    expect(await limit()).toEqual([{ custom_student_limit: null }]);
  });

  it('follows the current limit of the catalog', async () => {
    await api.query(`UPDATE plans SET student_limit = 3 WHERE code = 'BASIC'`);
    await entitlement([...EMAIL, '--plan', 'STANDARD']);
    await addActiveStudents(4);

    const result = await entitlement([...EMAIL, '--plan', 'BASIC']);

    expect(result.ok).toBe(false);
    expect(result.output).toContain('allows 3 active');
  });

  it('refuses a plan smaller than the active students', async () => {
    await entitlement([...EMAIL, '--plan', 'STANDARD']);
    await addActiveStudents(12);
    const before = await subscription();

    const result = await entitlement([
      ...EMAIL,
      '--plan',
      'BASIC',
      '--status',
      'ACTIVE',
    ]);

    expect(result.ok).toBe(false);
    expect(result.output).toContain('there are 12');
    expect(await subscription()).toEqual(before);
  });
});
