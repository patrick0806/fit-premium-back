import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { enrollAdmin } from './support/admin';
import { createTestApp, type TestApp } from './support/app';
import { accept, createCoach, invite, studentSignIn } from './support/studentFlow';
import { createTenant, seedStudents, studentOperations } from './support/students';

let api: TestApp;
let token: string;
let owner: Awaited<ReturnType<typeof createTenant>>;

beforeAll(async () => (api = await createTestApp()));
beforeEach(async () => {
  await api.reset();
  owner = await createTenant(api);
  ({ token } = await enrollAdmin(api));
});
afterAll(() => api.close());

const get = (path: string) => api.request('GET', `/admin${path}`, { token });
const changePlan = (body: object, id = owner.organizationId) =>
  api.request('PUT', `/admin/organizations/${id}/plan`, { token, body });
const saveCatalog = (basic: number, standard: number) =>
  api.request('PUT', '/admin/plans', {
    token,
    body: {
      BASIC: { studentLimit: basic, priceCents: 6000 },
      STANDARD: { studentLimit: standard, priceCents: 10000 },
    },
  });
const endTrial = () =>
  api.query(`UPDATE subscriptions SET trial_ends_at = now() - interval '1 day'`);
const reason = 'Pedido do personal';

describe('administrator panel', () => {
  it('shows indicators, lists and details without any student data', async () => {
    await seedStudents(api, owner.organizationId, 'ACTIVE', 4);
    await seedStudents(api, owner.organizationId, 'PENDING', 3);
    await seedStudents(api, owner.organizationId, 'SUSPENDED', 2);

    const overview = await get('/overview');
    expect(overview.body).toMatchObject({
      organizations: 1,
      byStatus: { TRIAL: 1, TRIAL_ENDED: 0, ACTIVE: 0 },
      byPlan: { BASIC: 1, STANDARD: 0, BUSINESS: 0 },
      newInLast30Days: 1,
      activeStudents: 4,
      atOrAboveLimit: 0,
    });
    const list = await get('/organizations?search=ana%20souza&plan=BASIC&status=TRIAL');
    expect(list.body).toMatchObject({ totalElements: 1, totalPages: 1 });
    expect((await get('/organizations?search=%25')).body.totalElements).toBe(0);
    expect((await get('/organizations?status=TRIAL_ENDED')).body.totalElements).toBe(0);

    const detail = await get(`/organizations/${owner.organizationId}`);
    expect(detail.body).toMatchObject({
      seats: { active: 4, limit: 10, available: 6 },
      students: { active: 4, pending: 3, suspended: 2 },
      priceCents: 6000,
    });
    const students = await api.query('SELECT id, name, email FROM students');
    const answered = JSON.stringify([overview.body, list.body, detail.body]);
    for (const student of students) {
      for (const value of Object.values(student)) {
        expect(answered).not.toContain(String(value));
      }
    }
    expect((await get('/organizations/00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  it('changes a plan, keeps the history and shows it to the owner', async () => {
    const inTrial = await changePlan({ plan: 'STANDARD', reason });
    expect(inTrial.body.code).toBe('trial_in_progress');
    await endTrial();
    expect((await changePlan({ plan: 'BUSINESS', reason })).status).toBe(400);
    expect((await changePlan({ plan: 'STANDARD' })).status).toBe(400);

    expect((await changePlan({ plan: 'STANDARD', reason })).status).toBe(204);
    const business = { plan: 'BUSINESS', studentLimit: 80, priceCents: null, reason };
    expect((await changePlan(business)).status).toBe(204);
    expect((await changePlan(business)).status).toBe(204);

    const history = await get(`/organizations/${owner.organizationId}/history?pageSize=1`);
    expect(history.body).toMatchObject({
      totalElements: 2,
      totalPages: 2,
      content: [
        {
          actorName: 'Ada Admin',
          before: { plan: 'STANDARD', studentLimit: 30 },
          after: { plan: 'BUSINESS', studentLimit: 80 },
          reason,
        },
      ],
    });
    const seen = await api.request('GET', '/organization/subscription', { token: owner.token });
    expect(seen.body).toMatchObject({
      plan: 'BUSINESS',
      priceCents: null,
      students: { limit: 80 },
      status: 'TRIAL',
    });
    const audit = JSON.stringify(await api.query('SELECT * FROM platform_audit_events'));
    expect(audit).not.toContain('ana@example.com');
  });

  it('applies nothing when the change cannot be recorded', async () => {
    await endTrial();
    await api.query(
      'ALTER TABLE platform_audit_events ADD CONSTRAINT forced_failure CHECK (false) NOT VALID',
    );
    try {
      expect((await changePlan({ plan: 'STANDARD', reason })).status).toBe(500);
      expect((await saveCatalog(15, 30)).status).toBe(500);
    } finally {
      await api.query('ALTER TABLE platform_audit_events DROP CONSTRAINT forced_failure');
    }
    expect(await api.query('SELECT plan FROM subscriptions')).toEqual([{ plan: 'BASIC' }]);
    expect((await get('/plans')).body.BASIC.studentLimit).toBe(10);
  });

  it('protects students when the catalog shrinks', async () => {
    await seedStudents(api, owner.organizationId, 'ACTIVE', 8);
    expect((await saveCatalog(10, 10)).status).toBe(400);
    const refused = await saveCatalog(7, 30);
    expect(refused.body.code).toBe('plan_limit_below_usage');
    expect(refused.body.details[0].additionalProperties).toEqual([{ organizations: 1 }]);
    expect((await saveCatalog(8, 30)).status).toBe(200);

    const history = await get('/plans/history');
    expect(history.body.totalElements).toBe(1);
    expect(history.body.content[0]).toMatchObject({
      before: { BASIC: { studentLimit: 10 } },
      after: { BASIC: { studentLimit: 8 } },
    });
  });

  it('never ends above the limit when a catalog cut races an activation', async () => {
    const students = studentOperations(api);
    for (let round = 0; round < 10; round++) {
      await api.query('DELETE FROM students');
      await saveCatalog(10, 30);
      await seedStudents(api, owner.organizationId, 'ACTIVE', 8);
      const [pending] = await seedStudents(api, owner.organizationId, 'PENDING', 1);
      const operations = [
        () => students.activate.execute(owner.organizationId, pending),
        async () => {
          const saved = await saveCatalog(8, 30);
          if (saved.status !== 200) throw new Error(saved.body.code);
        },
      ];
      if (round % 2) operations.reverse();

      const results = await Promise.allSettled(operations.map((run) => run()));

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    }
  });

  it('refuses owners, students and visitors on every operation', async () => {
    const id = owner.organizationId;
    const routes = [
      ['GET', '/admin/overview'],
      ['GET', '/admin/organizations'],
      ['GET', `/admin/organizations/${id}`],
      ['GET', `/admin/organizations/${id}/history`],
      ['PUT', `/admin/organizations/${id}/plan`],
      ['GET', '/admin/plans'],
      ['PUT', '/admin/plans'],
      ['GET', '/admin/plans/history'],
    ] as const;
    for (const [method, path] of routes) {
      expect((await api.request(method, path)).status).toBe(401);
      const asOwner = await api.request(method, path, { token: owner.token });
      // The owner has no second factor: refused before the role is looked at.
      expect([401, 403]).toContain(asOwner.status);
      expect(asOwner.body.content).toBeUndefined();
    }
  });

  it('refuses a student session', async () => {
    const coach = await createCoach(api, 'bia@example.com');
    await accept(api, coach, (await invite(api, coach)).token);
    const student = await studentSignIn(api, coach);

    for (const path of ['/overview', '/organizations', '/plans']) {
      const answer = await api.request('GET', `/admin${path}`, {
        token: student.body.accessToken,
      });
      expect(answer.status).toBe(401);
    }
  });
});
