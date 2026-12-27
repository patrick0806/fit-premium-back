import { drizzle } from 'drizzle-orm/node-postgres';
import { getDiskToken, type StorageDisk } from '@nestjs/storage';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OrganizationDeletionRepository } from '../../src/modules/organizations/deletion/organizationDeletion.repository';
import { OrganizationDeletionService } from '../../src/modules/organizations/deletion/organizationDeletion.service';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import { fullOrganization, snapshot } from './support/fullOrganization';
import { studentRefresh, studentSignIn } from './support/studentFlow';

let api: TestApp;
let pool: pg.Pool;
let repository: OrganizationDeletionRepository;
let service: OrganizationDeletionService;
let disk: StorageDisk;

beforeAll(async () => {
  api = await createTestApp();
  pool = new pg.Pool({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });
  repository = new OrganizationDeletionRepository(drizzle({ client: pool }));
  disk = api.app.get<StorageDisk>(getDiskToken('files'), { strict: false });
  service = new OrganizationDeletionService(repository, disk);
});
afterAll(async () => {
  await pool.end();
  await api.close();
});
beforeEach(() => api.reset());

const keys = async () =>
  (await disk.list()).entries.map((entry) => entry.key).sort();

describe('organization deletion', () => {
  it('erases everything of one organization and nothing of the other', async () => {
    const bia = await fullOrganization(api, 'bia@example.com');
    const rows = await snapshot(api);
    const files = await keys();
    const ana = await fullOrganization(api, 'ana@example.com');
    expect((await keys()).length).toBeGreaterThan(files.length);
    const accesses = (await snapshot(api)).access_records;
    expect(accesses.length).toBeGreaterThan(rows.access_records.length);

    const preview = await service.preview(ana.organizationId);
    expect(preview).toMatchObject({ students: 1, sessions: 1 });
    await service.delete(ana.organizationId, preview.name);

    // The law keeps the access records until their own term ends.
    expect(await snapshot(api)).toEqual({ ...rows, access_records: accesses });
    expect(accesses.join()).not.toMatch(/ana@|lia@|Ana Souza/);
    expect(accesses.join()).not.toContain(ana.organizationId);
    expect(await keys()).toEqual(files);
    expect((await api.request('GET', `/public/pages/${ana.slug}`)).status).toBe(
      404,
    );
    expect((await api.request('GET', `/public/pages/${bia.slug}`)).status).toBe(
      200,
    );
    // The address is free for whoever comes next.
    expect(
      await api.query('SELECT 1 FROM organizations WHERE slug = $1', [
        ana.slug,
      ]),
    ).toHaveLength(0);
  });

  it('ends what was open, and a new sign-up starts from nothing', async () => {
    const ana = await fullOrganization(api, 'ana@example.com');
    const student = await studentSignIn(api, ana.coach);
    const owner = await api.request('POST', '/auth/sign-in', {
      body: { login: 'ana@example.com', password: PASSWORD },
    });

    await api.query(
      `INSERT INTO platform_audit_events (actor_origin, action, organization_id)
       VALUES ('operator', 'organization.viewed', $1)`,
      [ana.organizationId],
    );

    await service.delete(ana.organizationId, 'Ana Souza Personal');

    // The history of what the platform did outlives the organization.
    expect(
      await api.query('SELECT organization_id FROM platform_audit_events'),
    ).toEqual([{ organization_id: ana.organizationId }]);

    for (const [path, token] of [
      ['/auth/me', owner.body.accessToken],
      ['/organization/students', owner.body.accessToken],
      ['/student/me', student.body.accessToken],
    ]) {
      expect((await api.request('GET', path, { token })).status).toBe(401);
    }
    expect(
      (await api.request('POST', '/auth/refresh', { refresh: owner.refresh }))
        .status,
    ).toBe(401);
    expect((await studentRefresh(api, student.studentRefresh!)).status).toBe(
      401,
    );
    await api.createOwner({ email: 'ana@example.com' });
    expect(await api.query('SELECT 1 FROM students')).toEqual([]);
  });

  it('changes nothing with another name', async () => {
    const ana = await fullOrganization(api, 'ana@example.com');
    const rows = await snapshot(api);
    const files = await keys();

    await expect(
      service.delete(ana.organizationId, 'ana souza personal'),
    ).rejects.toThrow('does not match');

    expect(await snapshot(api)).toEqual(rows);
    expect(await keys()).toEqual(files);
  });

  it('keeps the organization whole when the database fails', async () => {
    const ana = await fullOrganization(api, 'ana@example.com');
    const rows = await snapshot(api);
    const files = await keys();
    await api.query(
      'CREATE TABLE forced_block (id uuid REFERENCES organizations(id))',
    );
    try {
      await api.query('INSERT INTO forced_block VALUES ($1)', [
        ana.organizationId,
      ]);
      await expect(
        service.delete(ana.organizationId, 'Ana Souza Personal'),
      ).rejects.toThrow();
      expect(await keys()).toEqual(files);
    } finally {
      await api.query('DROP TABLE forced_block');
    }
    expect(await snapshot(api)).toEqual(rows);
  });

  it('reaches every table that points at a person or a tenant', async () => {
    expect(await repository.uncoveredTables()).toEqual([]);

    await api.query('CREATE TABLE forgotten (student_id uuid)');
    try {
      expect(await repository.uncoveredTables()).toEqual(['forgotten']);
    } finally {
      await api.query('DROP TABLE forgotten');
    }
  });
});
