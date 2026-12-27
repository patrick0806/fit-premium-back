import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  runPrivacyExport,
  USAGE,
} from '../../src/modules/organizations/privacy/command';
import { createTestApp, type TestApp } from './support/app';
import { fullOrganization, snapshot } from './support/fullOrganization';

let api: TestApp;
let pool: pg.Pool;
let folder: string;
let ana: Awaited<ReturnType<typeof fullOrganization>>;
let bia: Awaited<ReturnType<typeof fullOrganization>>;

beforeAll(async () => {
  api = await createTestApp();
  await api.reset();
  // The same student email in two organizations.
  bia = await fullOrganization(api, 'bia@example.com');
  ana = await fullOrganization(api, 'ana@example.com');
  pool = new pg.Pool({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  folder = await mkdtemp(join(tmpdir(), 'export-'));
});
afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
  await pool.end();
  await api.close();
});

const write = (path: string, content: string) =>
  writeFile(path, content, { flag: 'wx', mode: 0o600 });

async function run(...args: string[]) {
  const lines: string[] = [];
  await runPrivacyExport(args, drizzle({ client: pool }), write, (line) =>
    lines.push(line),
  );
  return lines.join('\n');
}

/** Every test request comes from this network. */
const ADDRESS = /"10\.\d+\.\d+\.\d+"|sourcePort|accessRecords/;
const SECRETS =
  /password|passwordHash|\$argon|\$2[aby]\$|\$scrypt|token|convite|redefinir/i;

describe('privacy export', () => {
  it('gathers one student, without secrets or anyone else', async () => {
    const before = await snapshot(api);
    const out = join(folder, 'student.json');

    const printed = await run('--student', ana.student.id, '--out', out);

    const text = await readFile(out, 'utf8');
    const data = JSON.parse(text);
    expect(data).toMatchObject({
      email: 'lia@example.com',
      internalNoteOfTheCoach: 'Observação de ana@example.com',
    });
    expect(data.legalAcceptances).toHaveLength(2);
    expect(data.plans[0].workouts[0].exercises).toHaveLength(1);
    expect(data.sessions).toHaveLength(1);
    expect(data.suspensions).toHaveLength(1);
    expect(data.plannedWeeklyFrequency).toHaveLength(1);
    expect(text).not.toMatch(SECRETS);
    expect(text).not.toMatch(ADDRESS);
    expect(text).not.toContain('bia@example.com');
    expect(text).not.toContain(bia.student.id);
    expect((await stat(out)).mode & 0o777).toBe(0o600);
    expect(printed).toContain('sessions: 1');
    expect(printed).not.toMatch(/lia|Lia|example/);
    expect(await snapshot(api)).toEqual(before);
  });

  it('gathers the organization of the request only', async () => {
    const out = join(folder, 'organization.json');

    await run('--organization', ana.organizationId, '--out', out);

    const text = await readFile(out, 'utf8');
    const data = JSON.parse(text);
    expect(data.owner[0].email).toBe('ana@example.com');
    expect(data.students).toHaveLength(1);
    expect(data.subscription[0]).toMatchObject({
      plan: 'BASIC',
      customStudentLimit: null,
      customPriceCents: null,
    });
    expect(data.trainingTemplates).toHaveLength(1);
    expect(data.organization.slug).toBe(ana.slug);
    expect(text).not.toMatch(SECRETS);
    expect(text).not.toMatch(ADDRESS);
    expect(text).not.toContain('bia');
  });

  it('keeps an existing file and writes none for who does not exist', async () => {
    const out = join(folder, 'kept.json');
    await writeFile(out, 'kept');

    await expect(
      run('--student', ana.student.id, '--out', out),
    ).rejects.toThrow('already exists');
    expect(await readFile(out, 'utf8')).toBe('kept');

    const missing = join(folder, 'missing.json');
    await expect(
      run(
        '--student',
        '00000000-0000-4000-8000-000000000000',
        '--out',
        missing,
      ),
    ).rejects.toThrow('Not found');
    await expect(stat(missing)).rejects.toThrow();
    await expect(run('--student', ana.student.id)).rejects.toThrow(USAGE);
  });
});
