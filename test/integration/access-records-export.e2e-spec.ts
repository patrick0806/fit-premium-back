import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AccessRecordsExportRepository } from '../../src/modules/accessRecords/export/accessRecordsExport.repository';
import { runAccessRecordsExport } from '../../src/modules/accessRecords/export/command';
import { createTestApp, type TestApp } from './support/app';

const ANA = '11111111-1111-4111-8111-111111111111';
const LIA = '22222222-2222-4222-8222-222222222222';
const IP = '203.0.113.10';
let api: TestApp;
let pool: pg.Pool;
let folder: string;

beforeAll(async () => {
  api = await createTestApp();
  pool = new pg.Pool({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
});
afterAll(async () => {
  await pool.end();
  await api.close();
});
beforeEach(async () => {
  await api.reset();
  folder = await mkdtemp(join(tmpdir(), 'access-'));
  await api.query(
    `INSERT INTO access_records (occurred_at, ip, source_port, account_type, account_id)
     VALUES ('2027-01-10T21:30:00-03:00', $1, 50123, 'user', $2),
            ('2027-01-12T00:00:00Z', $1, NULL, 'student', $3),
            ('2027-01-11T12:00:00Z', '203.0.113.99', 1, 'user', $2),
            ('2027-01-20T00:00:00Z', $1, 2, 'user', $2)`,
    [IP, ANA, LIA],
  );
  return () => rm(folder, { recursive: true, force: true });
});

async function run(...target: string[]) {
  const out = join(folder, 'records.json');
  const lines: string[] = [];
  await runAccessRecordsExport(
    [
      ...target,
      '--from',
      '2027-01-10T21:30:00-03:00',
      '--to',
      '2027-01-20T00:00:00Z',
      '--by',
      'Ada Operadora',
      '--reason',
      'processo 0001',
      '--out',
      out,
    ],
    new AccessRecordsExportRepository(drizzle({ client: pool })),
    (path, content) => writeFile(path, content, { flag: 'wx', mode: 0o600 }),
    (line) => lines.push(line),
  );
  return { out, printed: lines.join('\n') };
}
const audits = () =>
  api.query<{ after: object }>(
    `SELECT actor_origin, action, reason, organization_id, target_user_id, before, after
       FROM platform_audit_events`,
  );

describe('access records export', () => {
  it('gathers an address in a period, in UTC, and audits the reading', async () => {
    const { out, printed } = await run('--ip', IP);

    const { records } = JSON.parse(await readFile(out, 'utf8'));
    expect(records).toEqual([
      {
        occurredAt: '2027-01-11T00:30:00.000Z',
        ip: IP,
        sourcePort: 50123,
        accountType: 'user',
        accountId: ANA,
      },
      {
        occurredAt: '2027-01-12T00:00:00.000Z',
        ip: IP,
        sourcePort: null,
        accountType: 'student',
        accountId: LIA,
      },
    ]);
    expect((await stat(out)).mode & 0o777).toBe(0o600);
    expect(printed).toContain('Records: 2');
    expect(printed).not.toContain(IP);

    const found = await audits();
    expect(found).toEqual([
      {
        actor_origin: 'operator',
        action: 'access_records.read',
        reason: 'processo 0001',
        organization_id: null,
        target_user_id: null,
        before: null,
        after: {
          responsible: 'Ada Operadora',
          filter: 'ip',
          from: '2027-01-11T00:30:00.000Z',
          to: '2027-01-20T00:00:00.000Z',
          records: 2,
          startedAt: expect.any(String),
          finishedAt: expect.any(String),
        },
      },
    ]);
    expect(JSON.stringify(found)).not.toContain(IP);
    expect(await api.query('SELECT 1 FROM access_records')).toHaveLength(4);
  });

  it('gathers one account, from any address', async () => {
    const { out } = await run('--account', ANA);

    const { records } = JSON.parse(await readFile(out, 'utf8'));
    expect(records.map((record: { ip: string }) => record.ip)).toEqual([
      IP,
      '203.0.113.99',
    ]);
    expect(JSON.stringify(await audits())).not.toContain(ANA);
  });

  it('writes an empty list when there is nothing, still audited', async () => {
    const { out } = await run('--ip', '192.0.2.1');

    expect(JSON.parse(await readFile(out, 'utf8')).records).toEqual([]);
    expect(await audits()).toHaveLength(1);
  });

  it('keeps an existing file', async () => {
    await writeFile(join(folder, 'records.json'), 'kept');

    await expect(run('--ip', IP)).rejects.toThrow('already exists');
    expect(await readFile(join(folder, 'records.json'), 'utf8')).toBe('kept');
  });

  it('delivers nothing when the audit cannot be written', async () => {
    await api.query(
      `ALTER TABLE platform_audit_events ADD CONSTRAINT forced_failure
         CHECK (action <> 'access_records.read') NOT VALID`,
    );
    try {
      await expect(run('--ip', IP)).rejects.toThrow();
    } finally {
      await api.query(
        'ALTER TABLE platform_audit_events DROP CONSTRAINT forced_failure',
      );
    }
    expect(await readdir(folder)).toEqual([]);
    expect(await audits()).toEqual([]);
  });
});
