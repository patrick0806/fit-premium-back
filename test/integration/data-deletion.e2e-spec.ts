import { getDiskToken, type StorageDisk } from '@nestjs/storage';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DueDeletionsService } from '../../src/modules/dataDeletion/dueDeletions.service';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import { fullOrganization, snapshot } from './support/fullOrganization';
import { studentSignIn } from './support/studentFlow';

const DAY = 24 * 60 * 60 * 1000;

let api: TestApp;
let job: DueDeletionsService;
let disk: StorageDisk;

beforeAll(async () => {
  api = await createTestApp();
  job = api.app.get(DueDeletionsService, { strict: false });
  disk = api.app.get<StorageDisk>(getDiskToken('files'), { strict: false });
});
afterAll(() => api.close());
beforeEach(() => api.reset());

type Organization = Awaited<ReturnType<typeof fullOrganization>>;

const filesOf = async (id: string) =>
  (await disk.list()).entries.filter((entry) => entry.key.includes(id)).length;

const schedule = (
  { coach }: Organization,
  extra: { currentPassword?: string; organizationName?: string } = {},
) =>
  api.request('POST', '/organization/data/deletion', {
    token: coach.token,
    body: {
      currentPassword: PASSWORD,
      organizationName: 'Ana Souza Personal',
      ...extra,
    },
  });

const mailsTo = (email: string) =>
  api.mailbox.filter({ to: email }).map((mail) => mail.subject);

const days = (count: number) => new Date(Date.now() + count * DAY);

describe('deletion of the consultancy by its owner', () => {
  it('waits seven days, can be canceled, and then erases everything', async () => {
    const bia = await fullOrganization(api, 'bia@example.com');
    const ana = await fullOrganization(api, 'ana@example.com');
    const token = ana.coach.token;

    const preview = await api.request(
      'GET',
      '/organization/data/deletion/preview',
      { token },
    );
    expect(preview.body).toMatchObject({ students: 1, sessions: 1 });
    expect(preview.body.files).toBeGreaterThan(0);

    expect((await schedule(ana, { currentPassword: 'errada-1234' })).status)
      .toBe(422);
    expect((await schedule(ana, { organizationName: 'Outro' })).body.code).toBe(
      'organization_name_mismatch',
    );

    api.mailbox.clear();
    const asked = await schedule(ana);
    expect(asked.status).toBe(200);
    const date = asked.body.scheduledFor as string;
    expect((await schedule(ana)).body.scheduledFor).toBe(date);
    expect(mailsTo('ana@example.com')).toEqual([
      'A exclusão da sua conta está agendada',
    ]);

    // During the term everything works, and the student is told the date.
    const student = await studentSignIn(api, ana.coach);
    const profile = await api.request('GET', '/student/me', {
      token: student.body.accessToken,
    });
    expect(profile.body.closingOn).toBe(date);
    const organization = await api.request('GET', '/organization', { token });
    expect(organization.body.deletionScheduledFor).toBe(date);

    await job.execute(days(6));
    expect(await filesOf(ana.organizationId)).toBeGreaterThan(0);

    const canceled = await api.request(
      'DELETE',
      '/organization/data/deletion',
      { token },
    );
    expect(canceled.body).toEqual({ scheduledFor: null });
    await job.execute(days(8));
    expect(await filesOf(ana.organizationId)).toBeGreaterThan(0);

    await schedule(ana);
    api.mailbox.clear();
    const others = await snapshot(api);
    await Promise.all([job.execute(days(8)), job.execute(days(8))]);

    expect(mailsTo('ana@example.com')).toEqual(['Sua conta foi excluída']);
    expect(await filesOf(ana.organizationId)).toBe(0);
    expect(await filesOf(bia.organizationId)).toBeGreaterThan(0);
    const rows = await snapshot(api);
    expect(rows.organizations).toHaveLength(1);
    expect(rows.students).toHaveLength(others.students.length - 1);
    const records = rows.data_deletion_requests.join();
    expect(records).toContain(ana.organizationId);
    expect(records).not.toMatch(/@|Ana Souza|Lia/);
    expect((await api.request('GET', '/auth/me', { token })).status).toBe(401);
  });

  it('removes on the next run the files the storage refused to remove', async () => {
    const ana = await fullOrganization(api, 'ana@example.com');
    await schedule(ana);
    const refused = vi
      .spyOn(disk, 'delete')
      .mockRejectedValueOnce(new Error('unavailable'));

    await job.execute(days(8));
    expect(await api.query('SELECT 1 FROM organizations')).toHaveLength(0);
    expect(await filesOf(ana.organizationId)).toBeGreaterThan(0);

    await job.execute(days(8));
    refused.mockRestore();
    expect(await filesOf(ana.organizationId)).toBe(0);
    const [request] = await api.query<{ files_deleted_at: Date | null }>(
      'SELECT files_deleted_at FROM data_deletion_requests',
    );
    expect(request.files_deleted_at).not.toBeNull();
  });

  it('serves a blocked organization, and nobody but its owner', async () => {
    const ana = await fullOrganization(api, 'ana@example.com');
    const student = await studentSignIn(api, ana.coach);
    await api.query(`UPDATE subscriptions SET status = 'CANCELED'`);

    for (const token of [student.body.accessToken, undefined]) {
      const refused = await api.request('POST', '/organization/data/deletion', {
        token,
        body: {
          currentPassword: PASSWORD,
          organizationName: 'Ana Souza Personal',
        },
      });
      expect(refused.status).toBe(401);
    }
    const copy = await api.request('POST', '/organization/data/export', {
      token: ana.coach.token,
      body: { currentPassword: PASSWORD },
    });
    expect(copy.status).toBe(200);
    expect(copy.body.students[0].internalNoteOfTheCoach).toContain('ana@');
    expect(JSON.stringify(copy.body)).not.toMatch(/\$argon|passwordHash/);
    expect((await schedule(ana)).status).toBe(200);
  });
});

describe('the student', () => {
  it('downloads the own data without the note of the personal', async () => {
    const ana = await fullOrganization(api, 'ana@example.com');
    const student = await studentSignIn(api, ana.coach);
    const request = (currentPassword: string) =>
      api.request('POST', '/student/me/data-export', {
        token: student.body.accessToken,
        body: { currentPassword },
      });

    expect((await request('errada-1234')).status).toBe(422);
    const copy = await request(PASSWORD);
    expect(copy.status).toBe(200);
    expect(copy.body).toMatchObject({ email: 'lia@example.com' });
    expect(copy.body.plans.length).toBeGreaterThan(0);
    expect(JSON.stringify(copy.body)).not.toMatch(
      /Observação de|internalNote|password|\$argon|10\.0\./,
    );
  });

  it('erases the own account at once, in that organization only', async () => {
    const bia = await fullOrganization(api, 'bia@example.com');
    const ana = await fullOrganization(api, 'ana@example.com');
    const student = await studentSignIn(api, ana.coach);
    const request = (currentPassword: string) =>
      api.request('POST', '/student/me/deletion', {
        token: student.body.accessToken,
        body: { currentPassword },
      });

    expect((await request('errada-1234')).status).toBe(422);
    api.mailbox.clear();
    expect((await request(PASSWORD)).status).toBe(204);

    expect(
      await api.query('SELECT organization_id FROM students'),
    ).toEqual([{ organization_id: bia.organizationId }]);
    expect(mailsTo('lia@example.com')).toHaveLength(1);
    expect(mailsTo('ana@example.com')).toEqual([
      'Um aluno excluiu a própria conta',
    ]);
    expect(
      (
        await api.request('GET', '/student/me', {
          token: student.body.accessToken,
        })
      ).status,
    ).toBe(401);
    expect(
      await api.query('SELECT kind FROM data_deletion_requests'),
    ).toEqual([{ kind: 'STUDENT' }]);
  });
});
