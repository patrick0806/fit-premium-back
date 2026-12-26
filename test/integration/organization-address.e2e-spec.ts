import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { OrganizationAddressRepository } from '../../src/modules/organizations/address/addressChange.repository';
import { OrganizationAddressService } from '../../src/modules/organizations/address/addressChange.service';
import { PlatformAuditRepository } from '../../src/shared/repository/platformAudit.repository';
import { createTestApp, type TestApp } from './support/app';
import { preparePage, publish } from './support/brand';
import {
  accept,
  createCoach,
  invite,
  me,
  STUDENTS,
  studentRefresh,
} from './support/studentFlow';

let api: TestApp;
let pool: pg.Pool;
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
beforeEach(() => api.reset());
afterAll(async () => {
  await pool.end();
  await api.close();
});

function operator(audit?: PlatformAuditRepository) {
  const db = drizzle({ client: pool });
  return new OrganizationAddressService(
    new OrganizationAddressRepository(
      db,
      audit ?? new PlatformAuditRepository(db),
    ),
    'http://localhost:3000',
  );
}

/** A published page, one active student and one with an open invite. */
async function scene() {
  const coach = await createCoach(api);
  await preparePage(api, coach.token, 'ana-souza');
  coach.slug = 'ana-souza';
  await publish(api, coach.token);
  const active = await invite(api, coach);
  const session = await accept(api, coach, active.token);
  const pending = await invite(api, coach, 'joao@example.com');
  const [{ id }] = await api.query<{ id: string }>(
    'SELECT id FROM organizations',
  );
  return { coach, id, session, pending };
}

const organization = async (token: string) =>
  (await api.request('GET', '/organization', { token })).body;
const audit = () =>
  api.query(
    "SELECT * FROM platform_audit_events WHERE action = 'organization.slug_changed'",
  );

describe('change of address by the operator', () => {
  it('moves the addresses, expires the links and keeps the sessions', async () => {
    const { coach, id, session, pending } = await scene();

    const preview = await operator().preview(id, 'ana-forte');
    expect(preview).toMatchObject({ activeStudents: 1, openLinks: 1 });
    expect(await audit()).toHaveLength(0);

    await operator().change(id, 'ana-souza', 'ana-forte');

    for (const path of ['pages', 'student-access']) {
      const old = await api.request('GET', `/public/${path}/ana-souza`);
      const next = await api.request('GET', `/public/${path}/ana-forte`);
      expect([old.status, next.status]).toEqual([404, 200]);
    }
    coach.slug = 'ana-forte';
    expect((await accept(api, coach, pending.token)).body.code).toBe(
      'link_invalid',
    );
    const invited = await api.request('GET', `${STUDENTS}/${pending.id}`, {
      token: coach.token,
    });
    expect(invited.body.invite.state).toBe('EXPIRED');

    expect((await me(api, session.body.accessToken)).body.slug).toBe(
      'ana-forte',
    );
    expect((await studentRefresh(api, session.studentRefresh!)).status).toBe(
      200,
    );
    expect(await organization(coach.token)).toMatchObject({
      studentAccessAddress: 'http://localhost:3000/p/ana-forte/aluno',
      studentAddressChangedAt: expect.any(String),
    });
    const records = await audit();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      organization_id: id,
      actor_origin: 'operator',
      before: null,
      after: null,
    });
    expect(JSON.stringify(records[0])).not.toContain('ana-');
  });

  it('changes nothing when the record cannot be written', async () => {
    const { coach, id, pending } = await scene();
    const broken = {
      record: () => Promise.reject(new Error('audit down')),
    } as unknown as PlatformAuditRepository;

    await expect(
      operator(broken).change(id, 'ana-souza', 'ana-forte'),
    ).rejects.toThrow('audit down');

    expect((await organization(coach.token)).studentAddressChangedAt).toBeNull();
    expect((await api.request('GET', '/public/pages/ana-souza')).status).toBe(
      200,
    );
    expect((await accept(api, coach, pending.token)).status).toBe(200);
  });

  it('refuses an address in use and frees the one left behind', async () => {
    const { coach, id } = await scene();
    await createCoach(api, 'bia@example.com');
    const [{ slug: taken }] = await api.query<{ slug: string }>(
      'SELECT slug FROM organizations WHERE id <> $1',
      [id],
    );
    await expect(
      operator().change(id, 'ana-souza', taken),
    ).rejects.toThrow('already in use');

    await operator().change(id, 'ana-souza', 'ana-forte');
    const other = await api.createOwner({
      email: 'cris@example.com',
      organizationName: 'Ana Souza',
    });

    expect((await organization(other.token)).studentAccessAddress).toContain(
      '/p/ana-souza/aluno',
    );
    expect((await organization(coach.token)).studentAccessAddress).toContain(
      '/p/ana-forte/aluno',
    );
  });

  it('keeps the notice until the owner of that organization ends it', async () => {
    const { coach, id } = await scene();
    const other = await createCoach(api, 'bia@example.com');
    await operator().change(id, 'ana-souza', 'ana-forte');
    const acknowledge = (token: string) =>
      api.request('POST', '/organization/student-address/acknowledge', {
        token,
      });

    expect((await acknowledge(other.token)).status).toBe(204);
    expect((await organization(coach.token)).studentAddressChangedAt).not.toBeNull();

    expect((await acknowledge(coach.token)).status).toBe(204);
    expect((await acknowledge(coach.token)).status).toBe(204);
    expect((await organization(coach.token)).studentAddressChangedAt).toBeNull();
  });

  it('sets no notice for an organization without students', async () => {
    const coach = await createCoach(api);
    const [{ id, slug }] = await api.query<{ id: string; slug: string }>(
      'SELECT id, slug FROM organizations',
    );

    await operator().change(id, slug, 'novo-endereco');

    expect((await organization(coach.token)).studentAddressChangedAt).toBeNull();
  });
});
